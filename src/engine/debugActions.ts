import type { CampaignBundle } from './dataLoader';
import { type GameState, type OwnedAppliance, recalculatePlayerEffects } from './gameState';
import type { DebugEventType, DebugQueuedEvent } from './debugEvents';

/** Gameplay rules the player may switch on or off in the middle of a game. */
export type ToggleableRule =
  | 'helpfulUI'
  | 'useSkills'
  | 'dynamicSkillCaps'
  | 'wageScaledEmployability'
  | 'locationProbation';

export type DebugAction =
  | { type: 'debug_set_rule'; rule: ToggleableRule; value: boolean }
  | { type: 'debug_update_cash'; playerId: string; delta: number }
  | { type: 'debug_set_cash'; playerId: string; value: number }
  | { type: 'debug_set_mess'; playerId: string; value: number }
  | { type: 'debug_set_housing'; playerId: string; housingId: string }
  | { type: 'debug_toggle_appliance'; playerId: string; itemId: string; condition?: 'new' | 'used' }
  | { type: 'debug_toggle_book'; playerId: string; bookId: string }
  | { type: 'debug_set_economy_index'; value: number }
  | { type: 'debug_set_economy_trend'; value: number }
  | { type: 'debug_queue_event'; event: DebugQueuedEvent }
  | { type: 'debug_dequeue_event'; eventType: DebugEventType; playerId?: string }
  | { type: 'debug_clear_queue' }
  | {
      type: 'debug_apply_sandbox';
      playerId: string;
      housingId: string;
      mess: number;
      money: number;
      appliances: OwnedAppliance[];
      books: string[];
    };

export function isDebugAction(action: { type: string }): action is DebugAction {
  return action.type.startsWith('debug_');
}

function maybeRecalculateEffects(player: GameState['players'][number], campaign?: CampaignBundle) {
  if (!campaign) return player;
  if (campaign.config.gameRules?.usePhysicalMentalConditions && !campaign.config.statRules) {
    return player;
  }
  return recalculatePlayerEffects(player, campaign);
}

/**
 * Purely apply a debug intervention to GameState so live play and replay playback stay identical.
 */
export function applyDebugAction(
  state: GameState,
  action: DebugAction,
  campaign?: CampaignBundle
): GameState {
  switch (action.type) {
    case 'debug_set_rule':
      return { ...state, rules: { ...state.rules, [action.rule]: action.value } };

    case 'debug_update_cash':
      return {
        ...state,
        players: state.players.map(p =>
          p.id === action.playerId ? { ...p, money: Math.max(0, p.money + action.delta) } : p
        ),
      };

    case 'debug_set_cash':
      return {
        ...state,
        players: state.players.map(p =>
          p.id === action.playerId ? { ...p, money: Math.max(0, action.value) } : p
        ),
      };

    case 'debug_set_mess':
      return {
        ...state,
        players: state.players.map(p =>
          p.id === action.playerId
            ? maybeRecalculateEffects({ ...p, mess: Math.max(0, action.value) }, campaign)
            : p
        ),
      };

    case 'debug_set_housing':
      return {
        ...state,
        players: state.players.map(p =>
          p.id === action.playerId
            ? maybeRecalculateEffects({ ...p, currentHousingId: action.housingId }, campaign)
            : p
        ),
      };

    case 'debug_toggle_appliance': {
      const condition = action.condition ?? 'new';
      return {
        ...state,
        players: state.players.map(p => {
          if (p.id !== action.playerId) return p;
          const exists = p.inventory.appliances.some(a => a.id === action.itemId);
          const updated = exists
            ? p.inventory.appliances.filter(a => a.id !== action.itemId)
            : [
                ...p.inventory.appliances,
                {
                  id: action.itemId,
                  purchasePrice: 200,
                  purchaseSource: condition === 'new' ? ('socket_city' as const) : ('z_mart' as const),
                  condition,
                },
              ];
          return maybeRecalculateEffects(
            {
              ...p,
              inventory: {
                ...p.inventory,
                appliances: updated,
              },
            },
            campaign
          );
        }),
      };
    }

    case 'debug_toggle_book':
      return {
        ...state,
        players: state.players.map(p => {
          if (p.id !== action.playerId) return p;
          const currentBooks = p.inventory.books || [];
          const exists = currentBooks.includes(action.bookId);
          const updated = exists
            ? currentBooks.filter(b => b !== action.bookId)
            : [...currentBooks, action.bookId];
          return maybeRecalculateEffects(
            {
              ...p,
              inventory: {
                ...p.inventory,
                books: updated,
              },
            },
            campaign
          );
        }),
      };

    case 'debug_set_economy_index': {
      const minEconReading = campaign?.config.gameRules.minEconomicReading ?? state.rules.minEconomicReading;
      const clamped = Math.max(minEconReading, Math.min(90, action.value));
      return { ...state, economicIndex: clamped };
    }

    case 'debug_set_economy_trend': {
      const clamped = Math.max(-3, Math.min(3, action.value));
      return { ...state, economicTrend: clamped };
    }

    case 'debug_queue_event': {
      const { event } = action;
      const filtered = (state.debugQueue || []).filter(
        e => !(e.type === event.type && (event.playerId ? e.playerId === event.playerId : !e.playerId))
      );
      return {
        ...state,
        debugQueue: [...filtered, event],
      };
    }

    case 'debug_dequeue_event':
      return {
        ...state,
        debugQueue: (state.debugQueue || []).filter(
          e => !(e.type === action.eventType && (action.playerId ? e.playerId === action.playerId : !e.playerId))
        ),
      };

    case 'debug_clear_queue':
      return { ...state, debugQueue: [] };

    case 'debug_apply_sandbox':
      return {
        ...state,
        players: state.players.map(p =>
          p.id === action.playerId
            ? maybeRecalculateEffects(
                {
                  ...p,
                  currentHousingId: action.housingId,
                  mess: action.mess,
                  money: action.money,
                  inventory: {
                    ...p.inventory,
                    appliances: action.appliances,
                    books: action.books,
                  },
                },
                campaign
              )
            : p
        ),
      };
  }
}
