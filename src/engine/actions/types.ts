import type { PlayerState, GameRules, OwnedAppliance, PawnedItem, GameEvent, GameState } from '../gameState';
import type { CampaignBundle } from '../dataLoader';
import type { Random } from '../../utils/rng';
import type { EngineDecision } from '../replayTypes';
import type { DebugQueuedEvent } from '../debugEvents';

export type PawnableItem = OwnedAppliance | { id: string; purchasePrice: number; purchaseSource?: 'socket_city' | 'z_mart' | 'pawnshop'; condition?: 'new' | 'used'; isBook?: boolean; isBroken?: boolean };

/** Names an item the player owns. The engine looks up its value and condition itself. */
export interface PawnableRef {
  id: string;
  isBroken?: boolean;
  /** Tells apart copies bought at different prices. Only selects a copy: the engine never pays by it. */
  purchasePrice?: number;
}
/** Names an item held by the pawn shop. */
export interface PawnedRef { itemId: string }

export type FastFoodEatMode = 'quick' | 'dine_in';

/** What a player asks for. Prices are never part of an action: see `quotes.ts`. */
export type GameAction =
  | { type: 'apply'; jobId: string }
  | { type: 'work'; jobId: string; mode?: 'look_busy' | 'work_work' | 'face_time' | 'innovate' | 'show_initiative' }
  | { type: 'buy'; itemId: string; quantity?: number; eatMode?: FastFoodEatMode }
  | { type: 'buy_education_credit' }
  | { type: 'enroll'; degreeId: string }
  | { type: 'study'; degreeId: string }
  | { type: 'relax' }
  | { type: 'bank_transaction'; amount: number }
  | { type: 'open_broker' }
  | { type: 'move'; nodeId: string; passThrough?: boolean }
  | { type: 'buy_stock'; stockId: string; quantity: number }
  | { type: 'sell_stock'; stockId: string; quantity: number }
  /** `decline` hears the bank's offer, which takes time, and turns it down. */
  | { type: 'take_loan'; decline?: boolean }
  | { type: 'pay_loan'; amount?: number }
  | { type: 'resolve_weekend'; cardId: string }
  | { type: 'rent_transaction' }
  | { type: 'move_apartment'; housingId: string }
  | { type: 'pay_rent_advance' }
  | { type: 'pawn_item'; item: PawnableRef }
  | { type: 'pawn'; itemId: string }
  | { type: 'redeem_item'; item: PawnedRef }
  | { type: 'redeem'; itemId: string }
  | { type: 'buy_pawn_item'; item: PawnedRef; slotKey?: string }
  | { type: 'change_clothes'; clothes: 'casual' | 'dress' | 'business' | 'none' }
  | { type: 'ask_rent_extension' }
  | { type: 'clean' }
  | { type: 'call_cleaning_service' }
  | { type: 'socialize_guests' }
  | { type: 'appliance_maintenance'; applianceId: string; option: 'diy' | 'repairman' | 'throw_out' }
  | { type: 'pawn_knick_knacks'; count?: number; curioId?: string }
  | { type: 'resolve_appraisal_dilemma'; choiceIndex: number }
  | { type: 'resolve_mini_game'; choiceIndex: number }
  | { type: 'rummage_pawn_shop' }
  | { type: 'buy_rummage_item'; itemIndex?: number }
  | { type: 'buy_pawn_rummage_item'; itemIndex?: number }
  | { type: 'discard_inventory_item'; itemType: 'spare_parts' | 'knick_knacks'; count?: number; curioId?: string }
  | { type: 'tinker_spare_parts' }
  | { type: 'renegotiate_rent' }
  | { type: 'redraw_initiative' }
  | { type: 'close_rummage' }
  | { type: 'pass_pawn_rummage' }
  | { type: 'play_arcade' }
  | { type: 'stroll_park' }
  | { type: 'jog_park' }
  | { type: 'rest_bench' }
  | { type: 'relax_park' }
  | { type: 'workout_park' }
  | { type: 'hospital_urgent_care' }
  | { type: 'hospital_therapy' }
  | { type: 'hospital_donate_blood' }
  | { type: 'hospital_cafeteria' }
  | { type: 'prep_meal'; mealType: 'home_cooked' | 'microwave' | 'cold_meal' | 'canned' | 'fast_food' };

export interface ReducerContext {
  campaign: CampaignBundle;
  rules: GameRules;
  turn: number;
  economicIndex: number;
  rng: Random;
  state: GameState;
  engineDecisions?: EngineDecision[]; // Incoming decisions for replay
}

export interface ReducerResult {
  updatedPlayer: PlayerState;
  actionLog?: GameEvent | GameEvent[];
  updatedPawnShopItemsForSale?: PawnedItem[];
  updatedDebugQueue?: DebugQueuedEvent[];
  outEngineDecisions?: EngineDecision[];
}

export interface ActionHandlerResult {
  nextPlayer: PlayerState;
  actionLog?: GameEvent | GameEvent[];
  updatedPawnShopItemsForSale?: PawnedItem[];
  updatedDebugQueue?: DebugQueuedEvent[];
}
