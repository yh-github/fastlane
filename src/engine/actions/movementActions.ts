import type { GameEvent, PlayerState } from '../gameState';
import type { ReducerContext, ActionHandlerResult } from './types';
import type { ReplayContext } from '../replayTypes';
import { requireConfig } from '../rules';
import { spendHours } from '../timeManager';
import { buildAdjacencyMap, findShortestPath, buildEdgeWaypointMap, calculateTravelHours, getEdgeKey } from '../../graphics/pathfinding';
import { getBuildingAt, isInsideBuilding, leaveBuilding } from '../buildingExit';
import { canEnterBuilding, type BuildingEntryCheck } from '../buildingRules';
import { bestAvailableClothes } from '../clothes';

function entryDeniedLog(check: BuildingEntryCheck): GameEvent {
  return check.reason === 'rent_office_closed'
    ? { key: 'rentOffice.closed', params: { week: check.nextOpenWeek ?? 4 } }
    : { key: 'buildingModal.dontLiveHere' };
}

/** Go inside the building at the player's position, if there is one and they are allowed in. */
function enterBuilding(
  player: PlayerState,
  context: ReducerContext,
  charge: boolean
): { player: PlayerState; denied?: GameEvent } {
  const { campaign, turn, rules } = context;
  const buildingId = getBuildingAt(campaign, player.position);
  if (!buildingId) return { player };

  const check = canEnterBuilding(buildingId, player, turn, campaign, rules);
  if (!check.canEnter) return { player, denied: entryDeniedLog(check) };

  const cost = charge ? requireConfig(campaign.config.timeRules?.buildingEntryCost, 'timeRules.buildingEntryCost') : 0;
  const next = spendHours(player, cost);
  return { player: { ...next, turnFlags: { ...next.turnFlags, enteredBuildingThisTurn: buildingId } } };
}

/**
 * Walk to a node and go inside. The walk stops wherever the player runs out of
 * time. With `passThrough` the player only walks to the node, so a long walk can
 * be played one hop at a time with the same result.
 */
export function handleMoveAction(
  player: PlayerState,
  action: { type: 'move'; nodeId: string; passThrough?: boolean },
  context: ReducerContext,
  replayContext: ReplayContext
): ActionHandlerResult {
  const { campaign, rules } = context;

  if (player.position === action.nodeId) {
    const charge = Boolean(rules?.reenterCurrentLocationCost);
    if (charge && player.hoursRemaining <= 0) {
      return { nextPlayer: player, actionLog: { key: 'action.error.notEnoughTime' } };
    }
    const entry = enterBuilding(player, context, charge);
    return { nextPlayer: entry.player, actionLog: entry.denied };
  }

  const edgeWeights = buildEdgeWaypointMap(campaign.map.edges);
  const route = findShortestPath(buildAdjacencyMap(campaign.map.nodes), player.position, action.nodeId, edgeWeights);
  if (!route.found) return { nextPlayer: player };
  if (player.hoursRemaining <= 0) {
    return { nextPlayer: player, actionLog: { key: 'action.error.notEnoughTime' } };
  }

  const logs: GameEvent[] = [];
  let nextPlayer = player;
  let updatedDebugQueue: ActionHandlerResult['updatedDebugQueue'];

  if (isInsideBuilding(player, campaign)) {
    const exit = leaveBuilding(player, context, replayContext);
    nextPlayer = exit.player;
    if (exit.robbery) logs.push({ key: 'log.robbery' });
    if (exit.debugQueue !== context.state.debugQueue) updatedDebugQueue = exit.debugQueue;
  }

  for (let i = 1; i < route.path.length && nextPlayer.hoursRemaining > 0; i++) {
    const hop = route.path.slice(i - 1, i + 1);
    const totalWaypoints = edgeWeights.get(getEdgeKey(hop[0], hop[1])) ?? 1;
    const hours = calculateTravelHours({ path: hop, steps: 1, totalWaypoints, found: true }, campaign.config.mapRules);
    nextPlayer = {
      ...spendHours(nextPlayer, hours),
      position: route.path[i],
    };
  }

  if (rules?.autoEquipBestClothes) {
    nextPlayer = {
      ...nextPlayer,
      inventory: { ...nextPlayer.inventory, selectedClothes: bestAvailableClothes(nextPlayer.inventory) },
    };
  }

  if (!action.passThrough && nextPlayer.position === action.nodeId && nextPlayer.hoursRemaining > 0) {
    const entry = enterBuilding(nextPlayer, context, true);
    nextPlayer = entry.player;
    if (entry.denied) logs.push(entry.denied);
  }

  return {
    nextPlayer,
    actionLog: logs.length > 1 ? logs : logs[0],
    ...(updatedDebugQueue ? { updatedDebugQueue } : {}),
  };
}
