import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import type { GameEvent, GameState, StatModification } from '../engine/gameState';
import type { CampaignBundle } from '../engine/dataLoader';
import { processControllerAction, type ActionResult, type ControllerAction } from '../engine/gameController';
import { getBuildingAt, isInsideBuilding, type StreetRobbery } from '../engine/buildingExit';
import { getHomeNodeId } from '../engine/turnProcessor';
import { AiTurnMemory, executeAITurn, MAX_AI_ACTIONS_PER_TURN } from '../engine/aiEngine';
import type { ReplayData } from '../engine/replayTypes';
import type { DisplaySettings } from '../engine/displaySettings';
import { buildAdjacencyMap, findShortestPath, buildEdgeWaypointMap } from '../engine/pathfinding';
import { pulsePlayer, animateRobberInterception, animateDoorOpen } from '../graphics/mapRenderer';
import {
  animateHop,
  animateRunHome,
  asLogArray,
  calculateStatDiffsAndAnimate,
  showDestinationMarker,
  showOutcomeEffects,
  showPurchaseEffects,
  showRobberyEffects,
  simulateActionVisuals,
  type AppStatus,
  type LogEntry,
  type TriggerAnim,
} from './gameEngine';
import type { ActiveModal } from '../types/modal';

export type { AppStatus, LogEntry };

/**
 * Plays a game in the GUI. Every change to the game goes through `dispatch`,
 * which asks the engine controller for the outcome and records it for replays.
 * The rest of this hook only decides how to show those outcomes.
 */
export function useGameEngine(
  campaign: CampaignBundle,
  initialGameState: GameState,
  displaySettings: DisplaySettings,
  triggerAnim: TriggerAnim,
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
  const [activePlayerIndex, _setActivePlayerIndex] = useState(initialActivePlayerIndex ?? 0);
  const activePlayerIndexRef = useRef(activePlayerIndex);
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
      campaignId: campaign.id,
      rules: initialGameState.rules,
      startingState: initialGameState,
      steps: [],
      endStateHash: ''
    }
  );
  // Animated sequences outlive a render, so they read the settings of the moment
  const displayRef = useRef(displaySettings);
  displayRef.current = displaySettings;
  const pendingDestinationRef = useRef<string | null>(null);
  const isBusyRef = useRef<boolean>(false);
  const [isTravelling, setIsTravelling] = useState<boolean>(false);

  const setGameState = useCallback((updater: GameState | ((prev: GameState | null) => GameState | null)) => {
    const next = typeof updater === 'function' ? updater(gameStateRef.current) : updater;
    if (next) {
      gameStateRef.current = next;
      _setGameState(next);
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

  const adjacencyMap = useMemo(() => buildAdjacencyMap(campaign.map.nodes), [campaign]);
  const edgeWeights = useMemo(() => buildEdgeWaypointMap(campaign.map.edges), [campaign]);

  const getActivePlayer = () => gameStateRef.current.players[activePlayerIndexRef.current];

  const addLog = useCallback((event: GameEvent, week: number = gameStateRef.current.turn, playerId?: string) => {
    setLogs(prev => [...prev.slice(-9999), { week, event, playerId }]);
  }, []);

  const recordReplayAction = (action: ControllerAction, engineDecisions: ActionResult['outEngineDecisions'] = []) => {
    replayDataRef.current.steps.push({
      turn: gameStateRef.current.turn,
      playerIndex: activePlayerIndexRef.current,
      action,
      engineDecisions
    });
  };

  /** Apply an action for the active player. The engine decides the outcome. */
  const dispatch = (action: ControllerAction): ActionResult => {
    const before = gameStateRef.current;
    const playerIndex = activePlayerIndexRef.current;
    const isInside = isInsideBuilding(before.players[playerIndex], campaign);
    const result = processControllerAction(before, campaign, playerIndex, isInside, action);
    if (result.state !== before) {
      recordReplayAction(action, result.outEngineDecisions);
      setGameState(result.state);
    }
    if (result.nextPlayerIndex !== playerIndex) {
      activePlayerIndexRef.current = result.nextPlayerIndex;
      _setActivePlayerIndex(result.nextPlayerIndex);
    }
    return result;
  };

  const showRobbery = async ({ location, lostAmount, modifications }: StreetRobbery) => {
    const player = getActivePlayer();
    addLog({ key: 'log.robbery' }, undefined, player.id);
    showRobberyEffects({ location, lostAmount, modifications }, displayRef.current, triggerAnim);
    // The original's own chase is part of the notice below
    if (player.isAi || displayRef.current.guiStyle !== 'authentic') {
      await animateRobberInterception(activePlayerIndexRef.current);
    }

    if (!player.isAi) {
      await new Promise<void>(resolve => {
        setStreetRobberyNotice({
          lostAmount,
          location,
          modifications,
          onConfirm: () => {
            setStreetRobberyNotice(null);
            resolve();
          }
        });
      });
    }
  };

  const stepOutside = async () => {
    const { robbery } = dispatch({ type: 'exit_building' });
    if (robbery) await showRobbery(robbery);
  };

  const endTurn = async () => {
    if (getActivePlayer().hoursRemaining > 0) {
      dispatch({ type: 'finish_day' });
      // Let the clock visibly drop to 0 before the player runs home
      await new Promise(r => setTimeout(r, 100));
    }
    closeModal();
    await stepOutside();

    const player = getActivePlayer();
    const route = findShortestPath(adjacencyMap, player.position, getHomeNodeId(player, campaign), edgeWeights);
    if (route.found && route.path.length > 1) {
      setIsAnimating(true);
      setIsTravelling(true);
      await animateRunHome(campaign, displayRef.current, activePlayerIndexRef.current, route.path);
      setIsTravelling(false);
    }
    setIsAnimating(false);

    clearFloatingAnims?.();
    const { turnAdvanced, state } = dispatch({ type: 'end_turn' });
    if (!turnAdvanced) return;

    if (state.rules.turnStartAtHome && !state.players[0].isAi) {
      openModal({ type: 'building' });
    } else {
      closeModal();
    }
    if (state.players[0].turnFlags.freeNewspaper) {
      openModal({ type: 'newspaper' });
    }
  };

  const runOutOfTime = async () => {
    const player = getActivePlayer();
    addLog({ key: 'log.outOfTime', params: { name: player.name } }, undefined, player.id);
    await endTurn();
  };

  const dispatchMove = (nodeId: string, passThrough: boolean) => {
    const { id } = getActivePlayer();
    const { actionLog } = dispatch(passThrough ? { type: 'move', nodeId, passThrough } : { type: 'move', nodeId });
    asLogArray(actionLog).forEach(log => addLog(log, undefined, id));
  };

  /** Show the building the player just arrived at. */
  const openArrivalView = async (nodeId: string, animateDoor: boolean) => {
    const player = getActivePlayer();
    const buildingId = getBuildingAt(campaign, nodeId);
    if (player.isAi || !buildingId || !campaign.buildings.some(b => b.id === buildingId)) return;

    if (displayRef.current.guiStyle === 'authentic') {
      if (!isInsideBuilding(player, campaign)) return;
      if (animateDoor) await animateDoorOpen(buildingId);
    }
    openModal({ type: 'building' });
  };

  const enterCurrentBuilding = async (nodeId: string) => {
    if (getActivePlayer().isAi) return;
    dispatchMove(nodeId, false);
    if (getActivePlayer().hoursRemaining <= 0) {
      await runOutOfTime();
    } else {
      await openArrivalView(nodeId, false);
    }
  };

  /** Walk one hop at a time, so the clock ticks on the way and a new click can redirect the walk. */
  const walkTo = async (destination: string) => {
    let target = destination;
    closeModal();
    setIsAnimating(true);
    setIsTravelling(true);
    pendingDestinationRef.current = null;

    try {
      await stepOutside();

      while (getActivePlayer().position !== target && getActivePlayer().hoursRemaining > 0) {
        const from = getActivePlayer().position;
        const route = findShortestPath(adjacencyMap, from, target, edgeWeights);
        if (!route.found) break;

        const next = route.path[1];
        await animateHop(campaign, displayRef.current, activePlayerIndexRef.current, from, next, next === target);
        target = pendingDestinationRef.current ?? target;
        pendingDestinationRef.current = null;

        dispatchMove(next, next !== target);
        if (getActivePlayer().position !== next) break; // The engine refused the move
      }

      if (getActivePlayer().hoursRemaining <= 0) {
        await runOutOfTime();
      } else if (getActivePlayer().position === target) {
        await openArrivalView(target, true);
      }
    } finally {
      pendingDestinationRef.current = null;
      setIsTravelling(false);
      setIsAnimating(false);
    }
  };

  /** Run a sequence of animated actions; anything requested meanwhile is ignored. */
  const runExclusive = async (sequence: () => Promise<void>) => {
    if (isBusyRef.current) return;
    isBusyRef.current = true;
    try {
      await sequence();
    } finally {
      isBusyRef.current = false;
    }
  };

  const performAction = (action: ControllerAction) => {
    const { turn } = gameStateRef.current;
    const display = displayRef.current;
    const before = getActivePlayer();
    const { state, actionLog } = dispatch(action);
    const after = state.players[activePlayerIndexRef.current];

    if (action.type === 'buy' && action.itemId === 'newspaper' && after.money < before.money) {
      openModal({ type: 'newspaper' });
    }
    showPurchaseEffects(action, before, after, display, triggerAnim);

    if (actionLog) {
      const entries = asLogArray(actionLog);
      const graduation = entries.find(entry => entry.key === 'action.education.graduated');
      if (graduation && display.guiStyle === 'authentic') {
        openModal({ type: 'diploma', degreeName: String(graduation.params?.name ?? '') });
      }
      const diff = calculateStatDiffsAndAnimate(after, before, display, triggerAnim);
      showOutcomeEffects(action, entries, display, triggerAnim, triggerScreenShake);
      entries.forEach((log, index) => {
        const params = index === 0 && diff ? { ...log.params, diff } : { ...log.params };
        addLog({ ...log, params }, turn, after.id);
      });
    }

    return actionLog;
    // We intentionally do NOT auto-end the turn when hours drop to 0.
    // The player may still perform 0-cost actions (like buying items) while in the building.
    // Their turn will end when they attempt to move (leave the location).
  };

  const handleAction = async (action: ControllerAction): Promise<GameEvent | GameEvent[] | undefined> => {
    switch (action.type) {
      case 'end_turn':
        await runExclusive(endTurn);
        return undefined;

      case 'exit_building':
        await runExclusive(async () => {
          closeModal();
          await stepOutside();
        });
        return undefined;

      case 'move': {
        const { nodeId } = action;
        await runExclusive(() => {
          const player = getActivePlayer();
          // Out of hours: trying to go anywhere ends the turn
          if (player.hoursRemaining <= 0) return runOutOfTime();
          return player.position === nodeId ? enterCurrentBuilding(nodeId) : walkTo(nodeId);
        });
        return undefined;
      }

      default:
        return performAction(action);
    }
  };

  const handleNodeClick = async (nodeId: string) => {
    const player = getActivePlayer();
    if (player.isAi || player.pendingMiniGame || player.pendingAppraisalDilemma) return;

    showDestinationMarker(campaign, displayRef.current, nodeId);

    if (isBusyRef.current) {
      pendingDestinationRef.current = nodeId;
      return;
    }

    if (isAnimating) return;

    await handleAction({ type: 'move', nodeId });
  };

  const runAiTurn = async (isCancelled: () => boolean) => {
    const playerIndex = activePlayerIndexRef.current;
    const week = gameStateRef.current.turn;
    const isStillPlaying = () =>
      !isCancelled() &&
      gameStateRef.current.phase === 'playing' &&
      gameStateRef.current.turn === week &&
      activePlayerIndexRef.current === playerIndex;

    setIsAnimating(true);
    // Draw attention to the AI character before it starts moving
    await pulsePlayer(playerIndex);

    const memory = new AiTurnMemory();
    for (let actionCount = 0; isStillPlaying(); actionCount++) {
      const player = getActivePlayer();
      const [action] = executeAITurn(player, gameStateRef.current, campaign, memory);
      if (!action || actionCount >= MAX_AI_ACTIONS_PER_TURN) {
        await handleAction({ type: 'end_turn' });
        break;
      }

      if (action.type === 'move') {
        showDestinationMarker(campaign, displayRef.current, action.nodeId);
      }
      await simulateActionVisuals(action, {
        setIsBuildingModalOpen: (val: boolean) => {
          if (val) openModal({ type: 'building' });
          else closeModal();
        }
      });
      if (!isStillPlaying()) break;

      await handleAction(action);
      if (!isStillPlaying()) break;
      memory.recordOutcome(action, player, getActivePlayer());
      await new Promise(r => setTimeout(r, 600)); // Pause so people can follow along
    }

    if (!isCancelled()) {
      setIsAnimating(false);
    }
  };

  useEffect(() => {
    const player = gameState.players[activePlayerIndex];
    if (gameState.phase !== 'playing' || !player?.turnFlags?.hasSeenWeekend) return;

    if (!player.isAi) {
      // Pulse the human player once at the start of their turn
      if (lastPulsedRef.current.turn !== gameState.turn || lastPulsedRef.current.playerIndex !== activePlayerIndex) {
        lastPulsedRef.current = { turn: gameState.turn, playerIndex: activePlayerIndex };
        pulsePlayer(activePlayerIndex);
      }
      return;
    }

    let cancelled = false;
    runAiTurn(() => cancelled);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.phase, activePlayerIndex, gameState.players[activePlayerIndex]?.turnFlags?.hasSeenWeekend]);

  return {
    gameState,
    /** Overwrites the game outside the engine and the replay. For the dev-only test helpers. */
    setGameState,
    logs,
    activePlayerIndex,
    handleAction,
    handleNodeClick,
    replayData: replayDataRef.current,
    streetRobberyNotice,
    setStreetRobberyNotice,
    isTravelling
  };
}
