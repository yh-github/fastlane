import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { type GameState, type PlayerState, type StatModification, recalculatePlayerEffects } from '../engine/gameState';
import { processTurnStart } from '../engine/turnProcessor';
import { spendHours } from '../engine/timeManager';
import { type CampaignBundle } from '../engine/dataLoader';
import { buildAdjacencyMap, findShortestPath, buildEdgeWaypointMap, getEdgeKey } from '../graphics/pathfinding';
import { animatePlayerPath, pulsePlayer, showMapClick, animateRobberInterception, animateDoorOpen } from '../graphics/mapRenderer';
import { AUTHENTIC_BUILDINGS } from '../graphics/authenticData';
import { processStreetRobbery } from '../engine/eventEngine';
import { executeAITurn } from '../engine/aiEngine';
import { simulateActionVisuals } from '../engine/aiTranslator';
import { gameReducer, type GameAction } from '../engine/gameReducer';
import type { GameEvent } from '../engine/gameState';
import { Random } from '../utils/rng';
import { canEnterBuilding } from '../engine/buildingRules';
import type { ReplayData, EngineDecision, ReplayContext } from '../engine/replayTypes';
import type { ControllerAction } from '../engine/gameController';
import { calculateStatDiffsAndAnimate, type AppStatus, type LogEntry } from './gameEngine';
import type { ActiveModal } from '../types/modal';

export type { AppStatus, LogEntry };

export function useGameEngine(
  campaign: CampaignBundle,
  initialGameState: GameState,
  triggerAnim: (type: 'item' | 'emoji' | 'text', content: React.ReactNode, options?: any) => void,
  setIsAnimating: (val: boolean) => void,
  isAnimating: boolean,
  openModal: (modal: ActiveModal) => void,
  closeModal: () => void,
  triggerScreenShake?: (durationMs?: number) => void,
  clearFloatingAnims?: () => void,
  initialLogs?: LogEntry[],
  initialReplayData?: ReplayData | null,
  initialActivePlayerIndex?: number,
  isResumed?: boolean
) {
  const [gameState, _setGameState] = useState<GameState>(initialGameState);
  const gameStateRef = useRef<GameState>(initialGameState);
  const [logs, setLogs] = useState<LogEntry[]>(() =>
    initialLogs && initialLogs.length > 0
      ? initialLogs
      : [{ week: initialGameState.turn, event: { key: 'Game started. Good luck!' } }]
  );
  const [activePlayerIndex, setActivePlayerIndex] = useState(initialActivePlayerIndex ?? 0);
  const [streetRobberyNotice, setStreetRobberyNotice] = useState<{
    lostAmount: number;
    location: string;
    modifications?: StatModification[];
    onConfirm?: () => void;
  } | null>(null);
  const lastPulsedRef = useRef({ turn: -1, playerIndex: -1 });
  const replayDataRef = useRef<ReplayData>(
    initialReplayData || {
      version: '1.0.0',
      commitHash: 'unknown',
      campaignId: campaign.config.name,
      rules: initialGameState.rules,
      startingState: initialGameState,
      steps: [],
      endStateHash: ''
    }
  );
  const pendingDestinationRef = useRef<string | null>(null);
  const isMovingRef = useRef<boolean>(false);
  const [isTravelling, setIsTravelling] = useState<boolean>(false);

  const setGameState = useCallback((updater: GameState | ((prev: GameState | null) => GameState | null)) => {
    if (typeof updater === 'function') {
      const prev = gameStateRef.current;
      const next = updater(prev);
      if (next) {
        gameStateRef.current = next;
        _setGameState(next);
      }
    } else {
      gameStateRef.current = updater;
      _setGameState(updater);
    }
  }, []);

  useEffect(() => {
    if (isResumed) {
      return;
    }
    if (initialGameState.rules.turnStartAtHome && !initialGameState.players[0].isAi) {
      openModal({ type: 'building' });
    } else {
      closeModal();
    }
    if (initialGameState.players[0].turnFlags.freeNewspaper) {
      openModal({ type: 'newspaper' });
    }
  }, [initialGameState, openModal, closeModal, isResumed]);

  const adjacencyMap = useMemo(() => {
    if (!campaign) return new Map<string, string[]>();
    return buildAdjacencyMap(campaign.map.nodes);
  }, [campaign]);

  const edgeWeights = useMemo(() => {
    if (!campaign) return new Map<string, number>();
    return buildEdgeWaypointMap(campaign.map.edges);
  }, [campaign]);

  const addLog = useCallback((event: GameEvent, weekOverride?: number, playerId?: string) => {
    setLogs(prev => [...prev.slice(-9999), { week: weekOverride ?? gameStateRef.current?.turn ?? 1, event, playerId }]);
  }, []);

  const recordReplayAction = useCallback((action: ControllerAction, engineDecisions: EngineDecision[] = []) => {
    if (!replayDataRef.current) return;
    if (!replayDataRef.current.steps) replayDataRef.current.steps = [];
    replayDataRef.current.steps.push({
      turn: gameStateRef.current?.turn ?? 1,
      action,
      engineDecisions
    });
  }, []);

  const triggerRobberyNotificationAndAnim = async (
    robbedPlayer: PlayerState,
    preRobberyMoney: number,
    preRobberyHappiness: number,
    preRobberyMental: number,
    location: string
  ) => {
    if (robbedPlayer.money >= preRobberyMoney) return;
    const lostAmount = preRobberyMoney - robbedPlayer.money;
    const hapDiff = (robbedPlayer.happiness ?? 0) - (preRobberyHappiness ?? 0);
    const mentalDiff = (robbedPlayer.mentalCondition ?? 0) - (preRobberyMental ?? 0);

    const robberyMods: StatModification[] = [
      { stat: 'money', diff: -lostAmount }
    ];
    if (mentalDiff !== 0) {
      robberyMods.push({ stat: 'mental', diff: mentalDiff });
    }
    if (hapDiff !== 0) {
      robberyMods.push({ stat: 'happiness', diff: hapDiff });
    }

    addLog({ key: 'log.robbery' }, undefined, robbedPlayer.id);
    const rules = gameStateRef.current?.rules;
    if (rules?.enableAnimations) {
      triggerAnim('text', `-${lostAmount} 💸`, { sourceId: 'stat-money', customClass: 'anim-negative' });
      if (mentalDiff < 0) {
        triggerAnim('text', `${mentalDiff} 🧠`, { targetId: 'stat-mental', customClass: 'anim-negative' });
      }
      if (hapDiff < 0) {
        triggerAnim('text', `${hapDiff} 😊`, { targetId: 'stat-happiness', customClass: 'anim-negative' });
      }
    }
    robbedPlayer.newspaperHeadline = { key: 'newspaper.robbery' };

    await animateRobberInterception(activePlayerIndex);

    if (!robbedPlayer.isAi) {
      await new Promise<void>(resolve => {
        setStreetRobberyNotice({
          lostAmount,
          location,
          modifications: robberyMods,
          onConfirm: () => {
            setStreetRobberyNotice(null);
            resolve();
          }
        });
      });
    }
  };

  const endTurnSequence = async (updatedPlayers: PlayerState[]) => {
    let player = updatedPlayers[activePlayerIndex];
    const housingDef = campaign!.housing.find(h => h.id === player.currentHousingId);
    const homeNodeId = housingDef ? housingDef.homeNodeId : 'node_low_cost';
    const currentBuilding = campaign!.map.nodes.find(n => n.id === player.position)?.buildingId;
    const wasInside = player.turnFlags?.enteredBuildingThisTurn === currentBuilding && currentBuilding != null;
    closeModal();

    const currentState = gameStateRef.current!;
    const streetRobberyOnTurnEnd = currentState.rules.streetRobberyOnTurnEnd ?? true;
    const turnEndDecisions: EngineDecision[] = [];

    if (streetRobberyOnTurnEnd && wasInside && (currentBuilding === 'bank' || currentBuilding === 'blacks_market')) {
      const preRobberyMoney = player.money;
      const preRobberyHappiness = player.happiness;
      const preRobberyMental = player.mentalCondition || 0;
      const rng = new Random(currentState.rngState);
      const replayCtx: ReplayContext = { outDecisions: turnEndDecisions };
      const isForced = !!currentState.debugQueue?.some(e => e.type === 'street_robbery' && (e.playerId === player.id || !e.playerId));
      player = processStreetRobbery(player, currentBuilding, currentState.turn, rng, campaign, replayCtx, isForced, currentState.rules);
      if (player.money < preRobberyMoney) {
        player = { ...player, newspaperHeadline: { key: 'newspaper.robbery' } };
      }

      const newPlayers = [...updatedPlayers];
      newPlayers[activePlayerIndex] = player;
      updatedPlayers = newPlayers;
      setGameState(prev => prev ? {
        ...prev,
        players: updatedPlayers,
        rngState: rng.getState(),
        ...(isForced ? {
          debugQueue: (prev.debugQueue || []).filter(e => !(e.type === 'street_robbery' && (e.playerId === player.id || !e.playerId)))
        } : {})
      } : prev);

      await triggerRobberyNotificationAndAnim(player, preRobberyMoney, preRobberyHappiness, preRobberyMental, currentBuilding || '');
    }

    if (player.position !== homeNodeId) {
      setIsAnimating(true);
      setIsTravelling(true);
      const pathResult = findShortestPath(adjacencyMap, player.position, homeNodeId, edgeWeights);
      if (pathResult.found) {
        const useAuthentic = (gameStateRef.current?.rules.authenticCurvedPaths !== false) && !!campaign.map.authenticNodes;
        const pathCoords: { nodeId: string; x: number; y: number }[] = [];
        
        for (let i = 0; i < pathResult.path.length - 1; i++) {
          const u = pathResult.path[i];
          const v = pathResult.path[i + 1];
          const edge = campaign.map.edges?.find(
            e => (e.from === u && e.to === v) || (e.to === u && e.from === v)
          );
          if (useAuthentic && edge?.path && edge.path.length > 0) {
            const rawWps = edge.from === u ? edge.path : [...edge.path].reverse();
            for (const w of rawWps) {
              pathCoords.push({ nodeId: v, x: w.x, y: w.y });
            }
          }
          const isAuthentic = gameStateRef.current?.rules.guiStyle === 'authentic';
          const authBuilding = isAuthentic ? Object.values(AUTHENTIC_BUILDINGS).find(b => b.nodeId === v) : null;
          const isFinalHomeHop = i === pathResult.path.length - 2;
          const defaultTarget = (useAuthentic && campaign.map.authenticNodes?.[v]) || campaign.map.nodes.find(n => n.id === v);
          const targetCoord = (isFinalHomeHop && authBuilding)
            ? { x: authBuilding.waypointX * 3.75, y: authBuilding.waypointY * 3.75 }
            : defaultTarget;
          if (targetCoord) {
            pathCoords.push({ nodeId: v, x: targetCoord.x, y: targetCoord.y });
          }
        }
        const numHops = Math.max(1, pathResult.path.length - 1);
        const stepSpeedMs = Math.max(10, Math.round(150 / Math.max(1, pathCoords.length / numHops)));
        await animatePlayerPath(pathCoords, activePlayerIndex, stepSpeedMs, undefined, { easeOut: true });
      }
      setIsTravelling(false);
      setIsAnimating(false);
      // BUG FIX: Clone the array properly to prevent mutability leaks
      const newPlayers = [...updatedPlayers];
      player = { ...player, position: homeNodeId };
      newPlayers[activePlayerIndex] = player;
      updatedPlayers = newPlayers;
    }

    if (activePlayerIndex + 1 < updatedPlayers.length) {
      if (clearFloatingAnims) clearFloatingAnims();
      setGameState({ ...gameStateRef.current!, players: updatedPlayers });
      setActivePlayerIndex(activePlayerIndex + 1);
    } else {
      if (clearFloatingAnims) clearFloatingAnims();
      const outDecisions: EngineDecision[] = [];
      const replayCtx: ReplayContext = { outDecisions };
      const nextState = processTurnStart({ ...gameStateRef.current!, players: updatedPlayers }, campaign, replayCtx);
      
      if (replayDataRef.current) {
        if (!replayDataRef.current.steps) replayDataRef.current.steps = [];
        replayDataRef.current.steps.push({
          turn: gameStateRef.current!.turn,
          action: { type: 'end_turn' },
          engineDecisions: [...turnEndDecisions, ...outDecisions]
        });
      }

      setGameState(nextState);
      setActivePlayerIndex(0);
      if (nextState.rules.turnStartAtHome && !nextState.players[0].isAi) {
        openModal({ type: 'building' });
      } else {
        closeModal();
      }
      if (nextState.players[0].turnFlags.freeNewspaper) {
        openModal({ type: 'newspaper' });
      }
    }
  };

  const handleAction = async (payload: any) => {
    if (!gameStateRef.current || !campaign) return;
    const currentState = gameStateRef.current;

    if (payload.type === 'end-turn') {
      if (isMovingRef.current) return;
      isMovingRef.current = true;
      try {
        let updatedPlayers = [...currentState.players];
        // Zero out the remaining hours before running home
        updatedPlayers[activePlayerIndex] = { ...updatedPlayers[activePlayerIndex], hoursRemaining: 0 };
        setGameState({ ...currentState, players: updatedPlayers });

        // Allow a brief moment for the UI to update the hour counter to 0 before animating
        await new Promise(r => setTimeout(r, 100));

        await endTurnSequence(updatedPlayers);
      } finally {
        isMovingRef.current = false;
      }
      return;
    }

    if (payload.type === 'exit_building') {
      let updatedPlayers = [...currentState.players];
      let player = { ...updatedPlayers[activePlayerIndex] };
      const currentBuilding = campaign.map.nodes.find(n => n.id === player.position)?.buildingId;
      const wasInside = player.turnFlags?.enteredBuildingThisTurn === currentBuilding && currentBuilding != null;
      closeModal();

      if (
        currentState.rules.reenterCurrentLocationCost &&
        wasInside &&
        (currentBuilding === 'bank' || currentBuilding === 'blacks_market')
      ) {
        const streetRobberyOnTurnEnd = currentState.rules.streetRobberyOnTurnEnd ?? true;
        const canBeRobbed = player.hoursRemaining > 0 || (player.hoursRemaining <= 0 && streetRobberyOnTurnEnd);
        if (canBeRobbed) {
          const preRobberyMoney = player.money;
          const preRobberyHappiness = player.happiness;
          const preRobberyMental = player.mentalCondition || 0;
          const rng = new Random(currentState.rngState);
          const outDecisions: EngineDecision[] = [];
          const replayCtx: ReplayContext = { outDecisions };
          const isForced = !!currentState.debugQueue?.some(e => e.type === 'street_robbery' && (e.playerId === player.id || !e.playerId));
          player = processStreetRobbery(player, currentBuilding, currentState.turn, rng, campaign, replayCtx, isForced, currentState.rules);
          if (player.money < preRobberyMoney) {
            player = { ...player, newspaperHeadline: { key: 'newspaper.robbery' } };
          }

          if (player.turnFlags) {
            const { enteredBuildingThisTurn: _e, ...restFlags } = player.turnFlags;
            player.turnFlags = restFlags;
          }
          updatedPlayers[activePlayerIndex] = player;

          if (replayDataRef.current) {
            if (!replayDataRef.current.steps) replayDataRef.current.steps = [];
            replayDataRef.current.steps.push({
              turn: currentState.turn,
              action: { type: 'exit_building' },
              engineDecisions: outDecisions
            });
          }

          setGameState(prev => prev ? {
            ...prev,
            rngState: rng.getState(),
            players: updatedPlayers,
            ...(isForced ? {
              debugQueue: (prev.debugQueue || []).filter(e => !(e.type === 'street_robbery' && (e.playerId === player.id || !e.playerId)))
            } : {})
          } : prev);

          await triggerRobberyNotificationAndAnim(player, preRobberyMoney, preRobberyHappiness, preRobberyMental, currentBuilding || '');
        }
      } else if (currentState.rules.reenterCurrentLocationCost && player.turnFlags?.enteredBuildingThisTurn) {
        const { enteredBuildingThisTurn: _e, ...restFlags } = player.turnFlags;
        player.turnFlags = restFlags;
        updatedPlayers[activePlayerIndex] = player;
        setGameState(prev => prev ? { ...prev, players: updatedPlayers } : prev);
      }
      return;
    }

    if (payload.type === 'move') {
      let targetNodeId = payload.nodeId;
      let updatedPlayers = [...currentState.players];
      let player = { ...updatedPlayers[activePlayerIndex] };
      const activePlayer = updatedPlayers[activePlayerIndex];

      // If out of hours, attempting to exit/move anywhere immediately ends the turn and runs home
      if (player.hoursRemaining <= 0) {
        addLog({ key: 'log.outOfTime', params: { name: player.name } }, undefined, player.id);
        await endTurnSequence(updatedPlayers);
        return;
      }

      // If we are already there, just open the modal if it's a building (charging entry cost if rule enabled)
      if (player.position === targetNodeId) {
        const destNode = campaign.map.nodes.find(n => n.id === targetNodeId);
        if (!activePlayer.isAi && campaign!.buildings.some(b => b.id === destNode?.buildingId)) {
          const entryCheck = canEnterBuilding(destNode!.buildingId!, player, currentState.turn, campaign, currentState.rules);
          if (!entryCheck.canEnter) {
            if (entryCheck.reason === 'rent_office_closed') {
              addLog({ key: 'rentOffice.closed', params: { week: entryCheck.nextOpenWeek ?? 4 } }, undefined, player.id);
            } else if (entryCheck.reason === 'dont_live_here') {
              addLog({ key: 'buildingModal.dontLiveHere' }, undefined, player.id);
            }
            if (currentState.rules.guiStyle !== 'authentic') {
              openModal({ type: 'building' });
            }
            return;
          }
          if (currentState.rules.reenterCurrentLocationCost) {
            const entryCost = campaign.config.timeRules.buildingEntryCost || 2;
            player = spendHours(player, entryCost);
            if (player.turnFlags && destNode?.buildingId) {
              player.turnFlags = { ...player.turnFlags, enteredBuildingThisTurn: destNode.buildingId };
            }
            updatedPlayers[activePlayerIndex] = player;
            setGameState({ ...currentState, players: updatedPlayers });
            if (player.hoursRemaining <= 0) {
              addLog({ key: 'log.outOfTime', params: { name: player.name } }, undefined, player.id);
              await endTurnSequence(updatedPlayers);
              return;
            }
          }
          if (player.turnFlags && destNode?.buildingId) {
            player.turnFlags = { ...player.turnFlags, enteredBuildingThisTurn: destNode.buildingId };
            updatedPlayers[activePlayerIndex] = player;
            setGameState(prev => prev ? { ...prev, players: prev.players.map((p, idx) => idx === activePlayerIndex ? player : p) } : prev);
          }
          openModal({ type: 'building' });
        }
        return;
      }

      closeModal(); // Auto close menu immediately when walking away
      setIsAnimating(true);
      isMovingRef.current = true;
      setIsTravelling(true);
      pendingDestinationRef.current = null;

      try {
        const currentBuilding = campaign.map.nodes.find(n => n.id === player.position)?.buildingId;
        const wasInside = player.turnFlags?.enteredBuildingThisTurn === currentBuilding && currentBuilding != null;
        let moveRecorded = false;
        if (wasInside && (currentBuilding === 'bank' || currentBuilding === 'blacks_market')) {
          const preRobberyMoney = player.money;
          const preRobberyHappiness = player.happiness;
          const preRobberyMental = player.mentalCondition || 0;
          const rng = new Random(currentState.rngState);
          const outDecisions: EngineDecision[] = [];
          const replayCtx: ReplayContext = { outDecisions };
          const isForced = !!currentState.debugQueue?.some(e => e.type === 'street_robbery' && (e.playerId === player.id || !e.playerId));
          player = processStreetRobbery(player, currentBuilding, currentState.turn, rng, campaign, replayCtx, isForced, currentState.rules);
          if (player.money < preRobberyMoney) {
            player = { ...player, newspaperHeadline: { key: 'newspaper.robbery' } };
          }

          delete player.turnFlags?.enteredBuildingThisTurn;
          
          if (replayDataRef.current) {
            if (!replayDataRef.current.steps) replayDataRef.current.steps = [];
            replayDataRef.current.steps.push({
              turn: currentState.turn,
              action: { type: 'move', nodeId: targetNodeId },
              engineDecisions: outDecisions
            });
          }
          moveRecorded = true;

          // Commit robbed state immediately so backgrounding/autosave during modal cannot restore pre-robbery cash
          const robbedPlayers = [...updatedPlayers];
          robbedPlayers[activePlayerIndex] = player;
          setGameState(prev => prev ? {
            ...prev,
            rngState: rng.getState(),
            players: robbedPlayers,
            ...(isForced ? {
              debugQueue: (prev.debugQueue || []).filter(e => !(e.type === 'street_robbery' && (e.playerId === player.id || !e.playerId)))
            } : {})
          } : prev);

          await triggerRobberyNotificationAndAnim(player, preRobberyMoney, preRobberyHappiness, preRobberyMental, currentBuilding || '');
        }
        
        let pRef = { ...player };
        let stepsTaken = 0;

        const getNextHopCost = (fromId: string, toId: string): number => {
          const edgeKey = getEdgeKey(fromId, toId);
          const waypoints = edgeWeights.get(edgeKey);
          const mapRules = campaign.config.mapRules as any;
          const model = mapRules?.movementCostModel ?? (mapRules?.stepsPerHour ? 'waypoints' : 'hops');
          if (model === 'waypoints' && waypoints !== undefined) {
            const stepsPerHour = mapRules?.stepsPerHour ?? 14;
            return waypoints / stepsPerHour;
          }
          return mapRules?.movementCostPerNode ?? 0.5;
        };

        while (true) {
          // Check if destination was redirected while moving
          if (pendingDestinationRef.current && pendingDestinationRef.current !== targetNodeId) {
            targetNodeId = pendingDestinationRef.current;
            pendingDestinationRef.current = null;
          }

          if (pRef.position === targetNodeId) {
            break;
          }

          const pathResult = findShortestPath(adjacencyMap, pRef.position, targetNodeId, edgeWeights);
          if (!pathResult.found || pathResult.path.length < 2) {
            break;
          }

          const nextNodeId = pathResult.path[1];
          const nextNode = campaign.map.nodes.find(n => n.id === nextNodeId);
          if (!nextNode) break;

          const movementCost = getNextHopCost(pRef.position, nextNodeId);
          if (pRef.hoursRemaining <= 0) {
            break;
          }

          const useAuthentic = currentState.rules.authenticCurvedPaths !== false && !!campaign.map.authenticNodes;
          const edge = campaign.map.edges?.find(
            e => (e.from === pRef.position && e.to === nextNodeId) || (e.to === pRef.position && e.from === nextNodeId)
          );

          const isAuthentic = currentState.rules.guiStyle === 'authentic';
          const authBuilding = isAuthentic ? Object.values(AUTHENTIC_BUILDINGS).find(b => b.nodeId === nextNodeId) : null;
          const isFinalHop = nextNodeId === targetNodeId;
          const defaultTarget = (useAuthentic && campaign.map.authenticNodes?.[nextNodeId]) || { x: nextNode.x, y: nextNode.y };
          const targetCoord = (isFinalHop && authBuilding)
            ? { x: authBuilding.waypointX * 3.75, y: authBuilding.waypointY * 3.75 }
            : defaultTarget;

          if (useAuthentic && edge?.path && edge.path.length > 0) {
            const rawWaypoints = edge.from === pRef.position ? edge.path : [...edge.path].reverse();
            const fullHopPath = [
              ...rawWaypoints.map(w => ({ nodeId: nextNodeId, x: w.x, y: w.y })),
              { nodeId: nextNodeId, x: targetCoord.x, y: targetCoord.y }
            ];
            const stepSpeedMs = Math.max(12, Math.round(300 / fullHopPath.length));
            await animatePlayerPath(fullHopPath, activePlayerIndex, stepSpeedMs, undefined, { easeOut: isFinalHop });
          } else {
            await animatePlayerPath([{ nodeId: nextNodeId, x: targetCoord.x, y: targetCoord.y }], activePlayerIndex, 300, undefined, { easeOut: isFinalHop });
          }

          pRef = spendHours(pRef, movementCost);
          pRef.position = nextNodeId;
          stepsTaken++;

          setGameState(prev => {
            if (!prev) return prev;
            const newPlayers = [...prev.players];
            newPlayers[activePlayerIndex] = { ...pRef };
            return { ...prev, players: newPlayers };
          });

          if (pRef.hoursRemaining <= 0) {
            break;
          }
        }

        player = { ...pRef };

        if (currentState.rules.autoEquipBestClothes) {
          const hasCasual = player.inventory.casualClothesWeeks > 0;
          const hasDress = player.inventory.dressClothesWeeks > 0;
          const hasBusiness = player.inventory.businessClothesWeeks > 0;
          
          if (hasBusiness) player.inventory.selectedClothes = 'business';
          else if (hasDress) player.inventory.selectedClothes = 'dress';
          else if (hasCasual) player.inventory.selectedClothes = 'casual';
          else player.inventory.selectedClothes = 'none';
        }
        
        player = recalculatePlayerEffects(player, campaign);
        updatedPlayers[activePlayerIndex] = player;

        if (stepsTaken > 0 && !moveRecorded) {
          if (replayDataRef.current) {
            if (!replayDataRef.current.steps) replayDataRef.current.steps = [];
            replayDataRef.current.steps.push({
              turn: currentState.turn,
              action: { type: 'move', nodeId: targetNodeId },
              engineDecisions: []
            });
          }
        }

        if (player.hoursRemaining <= 0) {
          addLog({ key: 'log.outOfTime', params: { name: player.name } }, undefined, player.id);
          await endTurnSequence(updatedPlayers);
        } else {
          // If we reached the target destination and it has a building, apply entry cost if accessible
          const destNode = campaign.map.nodes.find(n => n.id === player.position);
          let canEnter = false;
          if (destNode && destNode.buildingId && player.position === targetNodeId) {
            const entryCheck = canEnterBuilding(destNode.buildingId, player, currentState.turn, campaign, currentState.rules);
            canEnter = entryCheck.canEnter;
            if (canEnter) {
              const entryCost = campaign.config.timeRules.buildingEntryCost || 2;
              player = spendHours(player, entryCost);
              if (player.turnFlags) {
                player.turnFlags = { ...player.turnFlags, enteredBuildingThisTurn: destNode.buildingId };
              }
              updatedPlayers[activePlayerIndex] = player;
            } else {
              if (entryCheck.reason === 'rent_office_closed') {
                addLog({ key: 'rentOffice.closed', params: { week: entryCheck.nextOpenWeek ?? 4 } }, undefined, player.id);
              } else if (entryCheck.reason === 'dont_live_here') {
                addLog({ key: 'buildingModal.dontLiveHere' }, undefined, player.id);
              }
            }
          }

          setGameState(prev => {
            if (!prev) return prev;
            return { ...prev, players: prev.players.map((p, idx) => idx === activePlayerIndex ? player : p) };
          });
          
          if (player.hoursRemaining <= 0) {
            addLog({ key: 'log.outOfTime', params: { name: player.name } }, undefined, player.id);
            await endTurnSequence(updatedPlayers);
          } else if (!activePlayer.isAi && player.position === targetNodeId) {
            const destNode = campaign.map.nodes.find(n => n.id === player.position);
            if (destNode && campaign.buildings.some(b => b.id === destNode.buildingId)) {
              if (currentState.rules.guiStyle === 'authentic') {
                if (canEnter && destNode.buildingId) {
                  await animateDoorOpen(destNode.buildingId);
                  openModal({ type: 'building' });
                }
              } else {
                openModal({ type: 'building' });
              }
            }
          }
        }
      } finally {
        isMovingRef.current = false;
        pendingDestinationRef.current = null;
        setIsTravelling(false);
        setIsAnimating(false);
      }
      return;
    }

    const prevState = gameStateRef.current;
    if (!prevState) return undefined;

    const updatedPlayers = [...prevState.players];
    const oldPlayer = { ...updatedPlayers[activePlayerIndex] };
    const rng = new Random(prevState.rngState);

    const { updatedPlayer: player, actionLog, updatedPawnShopItemsForSale, outEngineDecisions } = gameReducer(
      oldPlayer,
      payload as GameAction,
      {
        campaign: campaign!,
        rules: prevState.rules,
        turn: prevState.turn,
        economicIndex: prevState.economicIndex,
        rng,
        state: prevState
      }
    );

    updatedPlayers[activePlayerIndex] = player;

    const newState = { ...prevState, players: updatedPlayers, rngState: rng.getState() };
    if (updatedPawnShopItemsForSale) {
      newState.pawnShopItemsForSale = updatedPawnShopItemsForSale;
    }
    setGameState(newState);

    if (replayDataRef.current) {
      if (!replayDataRef.current.steps) replayDataRef.current.steps = [];
      replayDataRef.current.steps.push({
        turn: prevState.turn,
        action: payload,
        engineDecisions: outEngineDecisions || []
      });
    }

    // UI Side Effects
    if (payload.type === 'buy' && payload.itemId === 'newspaper') {
      if (player.money < oldPlayer.money) {
        openModal({ type: 'newspaper' });
      }
    } else if (payload.type === 'buy' && player.inventory.appliances.length > oldPlayer.inventory.appliances.length) {
      if (prevState.rules.enableAnimations) {
        triggerAnim('item', '📦', { targetId: 'btn-inventory' });
      }
    }

    // Process explicit diffs and attach to log
    if (actionLog) {
      const logsArray = Array.isArray(actionLog) ? actionLog : [actionLog];
      const diffStr = calculateStatDiffsAndAnimate(player, oldPlayer, prevState.rules, triggerAnim);

      for (const log of logsArray) {
        if (
          log.key === 'action.job.mistake' ||
          log.key === 'action.education.mistake' ||
          log.key === 'action.education.failedCourse' ||
          log.key === 'action.job.firedMistakes' ||
          log.key === 'action.rent.renegotiateMistake'
        ) {
          if (triggerScreenShake) triggerScreenShake(500);
          if (prevState.rules.enableAnimations) {
            let sourceId: string | undefined = undefined;
            if (payload.type === 'study' && payload.degreeId) {
              sourceId = `study-${payload.degreeId}`;
            } else if (payload.type === 'work') {
              sourceId = payload.mode ? `work-mode-${payload.mode}` : (payload.jobId ? `work-${payload.jobId}` : 'btn-work');
            }
            const animText = log.key === 'action.education.failedCourse' ? '❌ COURSE FAILED!' : '💥 MISTAKE!';
            triggerAnim('text', animText, { customClass: 'anim-mistake', sourceId });
          }
        } else if (log.key?.startsWith('action.job.innovateCap')) {
          if (prevState.rules.enableAnimations) {
            let sourceId: string | undefined = undefined;
            if (payload.type === 'work') {
              sourceId = payload.mode ? `work-mode-${payload.mode}` : (payload.jobId ? `work-${payload.jobId}` : 'btn-work');
            }
            triggerAnim('text', '💡 INNOVATION!', { customClass: 'anim-breakthrough', sourceId });
          }
        }
      }

      logsArray.forEach((log, index) => {
        const finalActionLog: GameEvent = { ...log, params: { ...log.params } };
        if (index === 0 && diffStr) {
          finalActionLog.params = { ...finalActionLog.params, diff: diffStr };
        }
        addLog(finalActionLog, prevState.turn, player.id);
      });
    }

    return actionLog;
    // We intentionally do NOT auto-end the turn when hours drop to 0.
    // The player may still perform 0-cost actions (like buying items) while in the building.
    // Their turn will end when they attempt to move (leave the location).
  };

  const handleNodeClick = async (nodeId: string) => {
    if (!gameStateRef.current || !campaign) return;
    const activePlayer = gameStateRef.current.players[activePlayerIndex];
    if (activePlayer?.isAi) return;
    if (activePlayer?.pendingMiniGame || activePlayer?.pendingAppraisalDilemma) return;

    const useAuthentic = (gameStateRef.current?.rules.authenticCurvedPaths !== false) && !!campaign.map.authenticNodes;
    const isAuthenticGui = gameStateRef.current?.rules.guiStyle === 'authentic';
    const authBuilding = isAuthenticGui ? Object.values(AUTHENTIC_BUILDINGS).find(b => b.nodeId === nodeId) : null;
    const authPos = useAuthentic ? campaign.map.authenticNodes?.[nodeId] : undefined;
    const node = campaign.map.nodes.find(n => n.id === nodeId);
    if (authBuilding) {
      showMapClick(authBuilding.doorX * 3.75, authBuilding.doorY * 3.75);
    } else if (authPos) {
      showMapClick(authPos.x, authPos.y);
    } else if (node) {
      showMapClick(node.x, node.y);
    }

    if (isMovingRef.current) {
      pendingDestinationRef.current = nodeId;
      return;
    }

    if (isAnimating) return;

    await handleAction({ type: 'move', nodeId });
  };

  useEffect(() => {
    // Human player pulse at start of turn
    const currentTurn = gameState?.turn;
    const playerFlags = gameState?.players[activePlayerIndex]?.turnFlags;
    if (gameState?.phase === 'playing' && !gameState.players[activePlayerIndex]?.isAi && playerFlags?.hasSeenWeekend) {
      if (lastPulsedRef.current.turn !== currentTurn || lastPulsedRef.current.playerIndex !== activePlayerIndex) {
        lastPulsedRef.current = { turn: currentTurn!, playerIndex: activePlayerIndex };
        pulsePlayer(activePlayerIndex);
      }
    }

    const hasSeenWeekend = gameState?.players[activePlayerIndex]?.turnFlags?.hasSeenWeekend;
    if (gameState?.phase === 'playing' && gameState.players[activePlayerIndex]?.isAi && hasSeenWeekend) {
      let cancelled = false;
      const runAi = async () => {
        setIsAnimating(true);
        
        // Pulse the AI character to draw attention before they start moving
        await pulsePlayer(activePlayerIndex);
        if (cancelled) return;
        
        let maxLoops = 20;
        const initialTurn = gameStateRef.current!.turn;
        const aiPlayerId = gameStateRef.current!.players[activePlayerIndex]?.id;
        
        while (maxLoops > 0 && !cancelled) {
          let stateSnapshot = gameStateRef.current!;
          
          if (stateSnapshot.turn !== initialTurn) break; // Turn advanced, break out
          if (stateSnapshot.players[activePlayerIndex]?.id !== aiPlayerId) break; // Player changed
          
          let player = stateSnapshot.players[activePlayerIndex];
          
          if (player.hoursRemaining <= 0) {
            await handleAction({ type: 'end-turn' });
            break;
          }

          const actions = executeAITurn(player, stateSnapshot, campaign!);
          if (actions.length === 0) {
            await handleAction({ type: 'end-turn' });
            break;
          }

          // Pre-action visual pacing
          if (actions[0].type === 'move') {
            const moveAct = actions[0] as { type: 'move'; nodeId: string };
            const useAuthentic = (stateSnapshot.rules.authenticCurvedPaths !== false) && !!campaign!.map.authenticNodes;
            const isAuthenticGui = stateSnapshot.rules.guiStyle === 'authentic';
            const authBuilding = isAuthenticGui ? Object.values(AUTHENTIC_BUILDINGS).find(b => b.nodeId === moveAct.nodeId) : null;
            const authPos = useAuthentic ? campaign!.map.authenticNodes?.[moveAct.nodeId] : undefined;
            const targetNode = campaign!.map.nodes.find(n => n.id === moveAct.nodeId);
            if (authBuilding) {
              showMapClick(authBuilding.doorX * 3.75, authBuilding.doorY * 3.75);
            } else if (authPos) {
              showMapClick(authPos.x, authPos.y);
            } else if (targetNode) {
              showMapClick(targetNode.x, targetNode.y);
            }
          }
          await simulateActionVisuals(actions[0], {
            setIsBuildingModalOpen: (val: boolean) => {
              if (val) openModal({ type: 'building' });
              else closeModal();
            }
          });
          if (cancelled) break;

          await handleAction(actions[0]);
          if (cancelled) break;
          await new Promise(r => setTimeout(r, 600)); // slightly longer delay for visual pathfinding feedback
          if (cancelled) break;

          // If the turn ended via the action (e.g. movement ran out of hours), stop
          let currentSnapshot = gameStateRef.current!;
          if (currentSnapshot.phase !== 'playing' || currentSnapshot.players[activePlayerIndex]?.hoursRemaining <= 0) {
            if (currentSnapshot.phase === 'playing') await handleAction({ type: 'end-turn' });
            break;
          }
          
          maxLoops--;
        }
        
        if (!cancelled) {
          setIsAnimating(false);
        }
      };
      runAi();
      return () => {
        cancelled = true;
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState?.phase, activePlayerIndex, gameState?.players[activePlayerIndex]?.turnFlags?.hasSeenWeekend]);

  return {
    status: 'ready' as const,
    campaign,
    gameState,
    setGameState,
    errorMsg: null,
    logs,
    setLogs,
    activePlayerIndex,
    setActivePlayerIndex,
    handleAction,
    handleNodeClick,
    addLog,
    recordReplayAction,
    replayData: replayDataRef.current,
    streetRobberyNotice,
    setStreetRobberyNotice,
    isTravelling
  };
}
