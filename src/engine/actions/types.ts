import type { PlayerState, GameRules, OwnedAppliance, PawnedItem, GameEvent, GameState } from '../gameState';
import type { CampaignBundle } from '../dataLoader';
import type { Random } from '../../utils/rng';
import type { EngineDecision } from '../replayTypes';
import type { DebugQueuedEvent } from '../debugEvents';

export type PawnableItem = OwnedAppliance | { id: string; purchasePrice: number; purchaseSource?: 'socket_city' | 'z_mart' | 'pawnshop'; condition?: 'new' | 'used'; isBook?: boolean; isBroken?: boolean };

export type FastFoodEatMode = 'quick' | 'dine_in';

export type GameAction =
  | { type: 'apply'; jobId: string; offeredWage?: number }
  | { type: 'work'; jobId: string; mode?: 'look_busy' | 'work_work' | 'face_time' | 'innovate' | 'show_initiative' }
  | { type: 'buy'; itemId: string; quantity?: number; eatMode?: FastFoodEatMode }
  | { type: 'buy_education_credit'; baseFee?: number }
  | { type: 'enroll'; degreeId: string }
  | { type: 'study'; degreeId: string }
  | { type: 'relax' }
  | { type: 'bank_transaction'; amount: number }
  | { type: 'open_broker' }
  | { type: 'move'; nodeId: string; passThrough?: boolean }
  | { type: 'buy_stock'; stockId: string; quantity: number; cost: number }
  | { type: 'sell_stock'; stockId: string; quantity: number; revenue: number }
  | { type: 'take_loan' }
  | { type: 'pay_loan'; amount?: number }
  | { type: 'resolve_weekend'; cardId: string }
  | { type: 'rent_transaction'; amount: number }
  | { type: 'move_apartment'; housingId: string; cost: number }
  | { type: 'pay_rent_advance'; amount: number }
  | { type: 'pawn_item'; item: PawnableItem; value: number }
  | { type: 'pawn'; itemId?: string; item?: PawnableItem; value?: number }
  | { type: 'redeem_item'; item: PawnedItem; cost: number }
  | { type: 'redeem'; itemId?: string; item?: PawnedItem; cost?: number }
  | { type: 'buy_pawn_item'; item: PawnedItem; cost: number; slotKey?: string }
  | { type: 'change_clothes'; clothes: 'casual' | 'dress' | 'business' | 'none' }
  | { type: 'ask_rent_extension' }
  | { type: 'clean' }
  | { type: 'call_cleaning_service' }
  | { type: 'socialize_guests' }
  | { type: 'appliance_maintenance'; applianceId: string; option: 'diy' | 'repairman' | 'throw_out' }
  | { type: 'pawn_knick_knacks'; count?: number; valuePerItem: number; curioId?: string }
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
