/**
 * buildingExit.ts — What happens when a player steps back out onto the street.
 */
import type { GameState, PlayerState, StatModification } from './gameState';
import type { CampaignBundle } from './dataLoader';
import type { GameRules } from './rules';
import type { ReplayContext } from './replayTypes';
import type { Random } from '../utils/rng';
import { processStreetRobbery } from './eventEngine';

export interface StreetRobbery {
  location: 'bank' | 'blacks_market';
  lostAmount: number;
  modifications: StatModification[];
}

export interface BuildingExitResult {
  player: PlayerState;
  debugQueue: GameState['debugQueue'];
  robbery?: StreetRobbery;
}

export function getBuildingAt(campaign: CampaignBundle, nodeId: string): string | undefined {
  return campaign.map?.nodes?.find(n => n.id === nodeId)?.buildingId;
}

/** Whether the player went inside the building they are standing at (rather than just walking up to it). */
export function isInsideBuilding(player: PlayerState, campaign: CampaignBundle): boolean {
  const building = getBuildingAt(campaign, player.position);
  return building !== undefined && player.turnFlags?.enteredBuildingThisTurn === building;
}

/**
 * Step out onto the street: clears the "inside" marker and runs the Wild Willy
 * check outside the Bank and Black's Market. The caller decides whether the
 * player was inside.
 */
export function leaveBuilding(
  player: PlayerState,
  context: { state: GameState; campaign: CampaignBundle; turn: number; rng: Random; rules?: GameRules },
  replay: ReplayContext
): BuildingExitResult {
  const { state, campaign, turn, rng, rules } = context;
  const location = getBuildingAt(campaign, player.position);
  let debugQueue = state.debugQueue;
  let next = player;
  let robbery: StreetRobbery | undefined;

  const canBeRobbed = player.hoursRemaining > 0 || (rules?.streetRobberyOnTurnEnd ?? true);
  if ((location === 'bank' || location === 'blacks_market') && canBeRobbed) {
    const isForcedEvent = (e: { type: string; playerId?: string }) =>
      e.type === 'street_robbery' && (e.playerId === player.id || !e.playerId);
    const isForced = Boolean(debugQueue?.some(isForcedEvent));
    next = processStreetRobbery(player, location, turn, rng, campaign, replay, isForced, rules);
    if (isForced) debugQueue = debugQueue!.filter(e => !isForcedEvent(e));

    if (next.money < player.money) {
      const lostAmount = player.money - next.money;
      const mentalDiff = (next.mentalCondition ?? 0) - (player.mentalCondition ?? 0);
      const happinessDiff = next.happiness - player.happiness;
      robbery = {
        location,
        lostAmount,
        modifications: [
          { stat: 'money', diff: -lostAmount },
          ...(mentalDiff !== 0 ? [{ stat: 'mental' as const, diff: mentalDiff }] : []),
          ...(happinessDiff !== 0 ? [{ stat: 'happiness' as const, diff: happinessDiff }] : []),
        ],
      };
      next = { ...next, newspaperHeadline: { key: 'newspaper.robbery' } };
    }
  }

  if (next.turnFlags?.enteredBuildingThisTurn) {
    const { enteredBuildingThisTurn: _entered, metBrokerThisVisit: _metBroker, ...turnFlags } = next.turnFlags;
    next = { ...next, turnFlags };
  }
  return { player: next, debugQueue, robbery };
}
