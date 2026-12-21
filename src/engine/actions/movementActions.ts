import type { PlayerState } from '../gameState';
import type { ReducerContext, ActionHandlerResult } from './types';
import type { ReplayContext } from '../replayTypes';
import { requireConfig } from '../rules';
import { spendHours } from '../timeManager';
import { buildAdjacencyMap, findShortestPath, buildEdgeWaypointMap, calculateTravelHours } from '../../graphics/pathfinding';
import { processStreetRobbery } from '../eventEngine';
import { canEnterBuilding } from '../buildingRules';

export function handleMoveAction(
  player: PlayerState,
  action: { type: 'move'; nodeId: string },
  context: ReducerContext,
  replayContext: ReplayContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  const nodeId = action.nodeId;
  if (nextPlayer.position === nodeId) {
    const destNode = context.campaign.map?.nodes?.find(n => n.id === nodeId);
    if (destNode && destNode.buildingId && context.rules?.reenterCurrentLocationCost) {
      const canEnter = canEnterBuilding(destNode.buildingId, nextPlayer, context.turn, context.campaign, context.rules).canEnter;
      if (canEnter) {
        const buildingEntryCost = requireConfig(context.campaign.config.timeRules?.buildingEntryCost, 'timeRules.buildingEntryCost');
        if (nextPlayer.hoursRemaining > 0) {
          nextPlayer = spendHours(nextPlayer, buildingEntryCost);
        } else {
          actionLog = { key: 'action.error.notEnoughTime' };
        }
      }
    }
    return { nextPlayer, actionLog };
  }

  const adjacencyMap = context.campaign.map?.nodes ? buildAdjacencyMap(context.campaign.map.nodes) : new Map<string, string[]>();
  const edgeWeights = context.campaign.map?.edges ? buildEdgeWaypointMap(context.campaign.map.edges) : undefined;
  const pathResult = context.campaign.map?.nodes
    ? findShortestPath(adjacencyMap, nextPlayer.position, nodeId, edgeWeights)
    : { found: true, steps: 1, totalWaypoints: 1, path: [] };

  let updatedDebugQueue = context.state.debugQueue;
  if (pathResult.found) {
    const walkHours = calculateTravelHours(pathResult, context.campaign.config.mapRules);
    let requiredHours = walkHours;

    const destNode = context.campaign.map?.nodes?.find(n => n.id === nodeId);
    let canEnter = false;
    if (destNode && destNode.buildingId) {
      canEnter = canEnterBuilding(destNode.buildingId, nextPlayer, context.turn, context.campaign, context.rules).canEnter;
      if (canEnter) {
        const buildingEntryCost = requireConfig(context.campaign.config.timeRules?.buildingEntryCost, 'timeRules.buildingEntryCost');
        requiredHours += buildingEntryCost;
      }
    }

    if (nextPlayer.hoursRemaining > 0) {
      const currentBuilding = context.campaign.map?.nodes?.find(n => n.id === nextPlayer.position)?.buildingId;
      const wasInside = nextPlayer.turnFlags?.enteredBuildingThisTurn === currentBuilding && currentBuilding != null;
      if (wasInside && (currentBuilding === 'bank' || currentBuilding === 'blacks_market')) {
        const preRobberyMoney = nextPlayer.money;
        const isForced = !!context.state.debugQueue?.some(e => e.type === 'street_robbery' && (e.playerId === nextPlayer.id || !e.playerId));
        nextPlayer = processStreetRobbery(nextPlayer, currentBuilding, context.turn, context.rng, context.campaign, replayContext, isForced);
        if (isForced && context.state.debugQueue) {
          updatedDebugQueue = context.state.debugQueue.filter(e => !(e.type === 'street_robbery' && (e.playerId === nextPlayer.id || !e.playerId)));
        }
        if (nextPlayer.money < preRobberyMoney) {
          actionLog = { key: 'log.robbery' };
        }
        delete nextPlayer.turnFlags?.enteredBuildingThisTurn;
      }

      nextPlayer.position = nodeId;
      nextPlayer = spendHours(nextPlayer, requiredHours);
      if (nextPlayer.turnFlags) {
        if (destNode?.buildingId && canEnter) {
          nextPlayer.turnFlags.enteredBuildingThisTurn = destNode.buildingId;
        } else {
          delete nextPlayer.turnFlags.enteredBuildingThisTurn;
        }
      }
    } else {
      actionLog = { key: 'action.error.notEnoughTime' };
    }
  }

  return { nextPlayer, actionLog, ...(updatedDebugQueue !== context.state.debugQueue ? { updatedDebugQueue } : {}) };
}
