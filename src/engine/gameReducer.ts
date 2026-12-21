import type { PlayerState, GameEvent, PawnedItem } from './gameState';
import { recalculatePlayerEffects } from './gameState';
import type { EngineDecision, ReplayContext } from './replayTypes';
import type { DebugQueuedEvent } from './debugEvents';
import { calcEconomyPrice } from './economyEngine';
import type { GameAction, ReducerContext, ReducerResult } from './actions';
import {
  handleApplyAction,
  handleWorkAction,
  handleBuyAction,
  handleBuyEducationCreditAction,
  handleEnrollAction,
  handleStudyAction,
  handleRelaxAction,
  handleCleanAction,
  handleCleaningServiceAction,
  handleSocializeAction,
  handleChangeClothesAction,
  handlePrepMealAction,
  handleMoveAction,
  handleBankTransactionAction,
  handleOpenBrokerAction,
  handleBuyStockAction,
  handleSellStockAction,
  handleTakeLoanAction,
  handlePayLoanAction,
  handleRentTransactionAction,
  handleMoveApartmentAction,
  handlePayRentAdvanceAction,
  handleAskRentExtensionAction,
  handlePawnItemAction,
  handleRedeemItemAction,
  handleBuyPawnItemAction,
  handlePawnKnickKnacksAction,
  handleApplianceMaintenanceAction,
  handleResolveAppraisalDilemmaAction,
  handleRedrawInitiativeAction,
  handleRummagePawnShopAction,
  handleBuyRummageItemAction,
  handleCloseRummageAction,
  handleDiscardInventoryItemAction,
  handleTinkerSparePartsAction,
  handleRenegotiateRentAction,
  handlePlayArcadeAction,
  handleRelaxParkAction,
  handleWorkoutParkAction,
  handleParkStrollAction,
  handleParkJogAction,
  handleParkRestAction,
  handleHospitalUrgentCareAction,
  handleHospitalTherapyAction,
  handleHospitalDonateBloodAction,
  handleHospitalCafeteriaAction,
  handleResolveWeekendAction
} from './actions';

export type { GameAction, ReducerContext, ReducerResult } from './actions';

export function gameReducer(
  player: PlayerState,
  action: GameAction,
  context: ReducerContext
): ReducerResult {
  let nextPlayer = structuredClone(player);
  let actionLog: GameEvent | GameEvent[] | undefined = undefined;
  let updatedPawnShopItemsForSale: PawnedItem[] | undefined = undefined;
  let updatedDebugQueue: DebugQueuedEvent[] | undefined = undefined;
  const outEngineDecisions: EngineDecision[] = [];
  const replayContext: ReplayContext = {
    inDecisions: context.engineDecisions,
    outDecisions: outEngineDecisions
  };

  // If there's a pending dilemma, block all other actions until resolved (except initiative redraw)
  const hasPendingMiniGame = player.pendingMiniGame || player.pendingAppraisalDilemma;
  if (
    hasPendingMiniGame &&
    action.type !== 'resolve_appraisal_dilemma' &&
    action.type !== 'resolve_mini_game' &&
    action.type !== 'redraw_initiative'
  ) {
    return {
      updatedPlayer: nextPlayer,
      actionLog: { key: 'action.error.mustResolveDilemma' }
    };
  }

  let res;
  switch (action.type) {
    case 'apply':
      res = handleApplyAction(nextPlayer, action, context, replayContext);
      break;
    case 'work':
      res = handleWorkAction(nextPlayer, action, context, replayContext);
      break;
    case 'buy':
      res = handleBuyAction(nextPlayer, action, context);
      break;
    case 'buy_education_credit':
      res = handleBuyEducationCreditAction(nextPlayer, action, context);
      break;
    case 'enroll':
      res = handleEnrollAction(nextPlayer, action, context);
      break;
    case 'study':
      res = handleStudyAction(nextPlayer, action, context, replayContext);
      break;
    case 'relax':
      res = handleRelaxAction(nextPlayer, action, context);
      break;
    case 'prep_meal':
      res = handlePrepMealAction(nextPlayer, action, context);
      break;
    case 'clean':
      res = handleCleanAction(nextPlayer, action, context, replayContext);
      break;
    case 'call_cleaning_service':
      res = handleCleaningServiceAction(nextPlayer, action, context);
      break;
    case 'socialize_guests':
      res = handleSocializeAction(nextPlayer, action, context, replayContext);
      break;
    case 'change_clothes':
      res = handleChangeClothesAction(nextPlayer, action, context);
      break;
    case 'move':
      res = handleMoveAction(nextPlayer, action, context, replayContext);
      break;
    case 'bank_transaction':
      res = handleBankTransactionAction(nextPlayer, action);
      break;
    case 'open_broker':
      res = handleOpenBrokerAction(nextPlayer, action, context);
      break;
    case 'buy_stock':
      res = handleBuyStockAction(nextPlayer, action);
      break;
    case 'sell_stock':
      res = handleSellStockAction(nextPlayer, action);
      break;
    case 'take_loan':
      res = handleTakeLoanAction(nextPlayer, action, context);
      break;
    case 'pay_loan':
      res = handlePayLoanAction(nextPlayer, action, context);
      break;
    case 'rent_transaction':
      res = handleRentTransactionAction(nextPlayer, action, context);
      break;
    case 'move_apartment':
      res = handleMoveApartmentAction(nextPlayer, action, context);
      break;
    case 'pay_rent_advance':
      res = handlePayRentAdvanceAction(nextPlayer, action);
      break;
    case 'ask_rent_extension':
      res = handleAskRentExtensionAction(nextPlayer, action, context, replayContext);
      break;
    case 'pawn':
    case 'pawn_item': {
      let item = (action as any).item;
      let val = (action as any).value;
      if (!item && (action as any).itemId) {
        const id = (action as any).itemId;
        item = nextPlayer.inventory?.appliances?.find(a => a.id === id)
          || (nextPlayer.inventory?.books?.includes(id)
            ? { id, purchasePrice: context.campaign?.items?.find(i => i.id === id)?.basePrice ?? 50, isBook: true }
            : undefined);
      }
      if (!item) {
        res = { nextPlayer, actionLog: { key: 'action.error.itemNotOwned' } };
        break;
      }
      if (val === undefined && item) {
        const itemDef = context.campaign?.items?.find(i => i.id === item.id);
        const basePrice = itemDef?.basePrice ?? item.purchasePrice ?? 50;
        const payoutRate = context.campaign?.config?.economyRules?.pawnPayoutRate ?? 0.4;
        const econIndex = context.economicIndex ?? context.state?.economicIndex ?? 0;
        const standardVal = Math.floor(calcEconomyPrice(basePrice, econIndex, false, context.campaign?.config?.economyRules) * payoutRate);
        val = item.isBroken ? Math.floor(standardVal * 0.25) : standardVal;
      }
      res = handlePawnItemAction(nextPlayer, { type: 'pawn_item', item, value: val }, context);
      break;
    }
    case 'redeem':
    case 'redeem_item': {
      let item = (action as any).item;
      let cost = (action as any).cost;
      if (!item && (action as any).itemId) {
        const id = (action as any).itemId;
        item = nextPlayer.inventory?.pawnedItems?.find(p => p.itemId === id);
      }
      if (cost === undefined && item) {
        const itemDef = context.campaign?.items?.find(i => i.id === item.itemId);
        const basePrice = itemDef?.basePrice ?? item.originalPrice;
        const redeemRate = context.campaign?.config?.economyRules?.pawnRedeemRate ?? 0.5;
        const econIndex = context.economicIndex ?? context.state?.economicIndex ?? 0;
        cost = context.rules?.preventPawnArbitrage
          ? Math.floor(calcEconomyPrice(basePrice, econIndex, false, context.campaign?.config?.economyRules) * redeemRate)
          : item.redeemCost;
      }
      if (item) {
        res = handleRedeemItemAction(nextPlayer, { type: 'redeem_item', item, cost }, context);
      } else {
        res = { nextPlayer, actionLog: { key: 'action.error.noItemToRedeem' } };
      }
      break;
    }
    case 'buy_pawn_item':
      res = handleBuyPawnItemAction(nextPlayer, action, context);
      break;
    case 'appliance_maintenance':
      res = handleApplianceMaintenanceAction(nextPlayer, action, context, replayContext);
      break;
    case 'pawn_knick_knacks':
      res = handlePawnKnickKnacksAction(nextPlayer, action, context);
      break;
    case 'resolve_appraisal_dilemma':
    case 'resolve_mini_game':
      res = handleResolveAppraisalDilemmaAction(nextPlayer, action, context);
      break;
    case 'redraw_initiative':
      res = handleRedrawInitiativeAction(nextPlayer, action, context, replayContext);
      break;
    case 'rummage_pawn_shop':
      res = handleRummagePawnShopAction(nextPlayer, action, context, replayContext);
      break;
    case 'buy_pawn_rummage_item':
    case 'buy_rummage_item':
      res = handleBuyRummageItemAction(nextPlayer, action, context);
      break;
    case 'pass_pawn_rummage':
    case 'close_rummage':
      res = handleCloseRummageAction(nextPlayer, action, context);
      break;
    case 'discard_inventory_item':
      res = handleDiscardInventoryItemAction(nextPlayer, action, context);
      break;
    case 'tinker_spare_parts':
      res = handleTinkerSparePartsAction(nextPlayer, action, context, replayContext);
      break;
    case 'renegotiate_rent':
      res = handleRenegotiateRentAction(nextPlayer, action, context, replayContext);
      break;
    case 'play_arcade':
      res = handlePlayArcadeAction(nextPlayer, action, context, replayContext);
      break;
    case 'relax_park':
      res = handleRelaxParkAction(nextPlayer, action, context, replayContext);
      break;
    case 'workout_park':
      res = handleWorkoutParkAction(nextPlayer, action, context, replayContext);
      break;
    case 'stroll_park':
      res = handleParkStrollAction(nextPlayer, action, context, replayContext);
      break;
    case 'jog_park':
      res = handleParkJogAction(nextPlayer, action, context, replayContext);
      break;
    case 'rest_bench':
      res = handleParkRestAction(nextPlayer, action, context, replayContext);
      break;
    case 'hospital_urgent_care':
      res = handleHospitalUrgentCareAction(nextPlayer, action, context);
      break;
    case 'hospital_therapy':
      res = handleHospitalTherapyAction(nextPlayer, action, context);
      break;
    case 'hospital_donate_blood':
      res = handleHospitalDonateBloodAction(nextPlayer, action, context);
      break;
    case 'hospital_cafeteria':
      res = handleHospitalCafeteriaAction(nextPlayer, action, context);
      break;
    case 'resolve_weekend':
      res = handleResolveWeekendAction(nextPlayer, action, context, replayContext);
      break;
  }

  if (res) {
    nextPlayer = res.nextPlayer;
    actionLog = res.actionLog;
    if (res.updatedPawnShopItemsForSale !== undefined) {
      updatedPawnShopItemsForSale = res.updatedPawnShopItemsForSale;
    }
    if (res.updatedDebugQueue !== undefined) {
      updatedDebugQueue = res.updatedDebugQueue;
    }
  }

  // If a player interacted at a building location, track that they were inside it
  if (action.type !== 'move' && action.type !== 'resolve_weekend') {
    const currentBuilding = context.campaign.map?.nodes?.find(n => n.id === nextPlayer.position)?.buildingId;
    if (currentBuilding && nextPlayer.turnFlags) {
      nextPlayer.turnFlags.enteredBuildingThisTurn = currentBuilding;
    }
  }

  // Always sync active effects after an action
  nextPlayer = recalculatePlayerEffects(nextPlayer, context.campaign);

  // Dynamically generate categories based on state diff
  const categories = new Set<string>();
  if (player.money !== nextPlayer.money || player.bankSavings !== nextPlayer.bankSavings) categories.add('money');
  if (player.happiness !== nextPlayer.happiness) categories.add('happiness');
  if (player.dependability !== nextPlayer.dependability) categories.add('dependability');
  if (player.experience !== nextPlayer.experience) categories.add('experience');
  if (player.relaxation !== nextPlayer.relaxation) categories.add('relaxation');
  if (player.lifestyle !== nextPlayer.lifestyle) categories.add('lifestyle');
  if (player.mentalCondition !== nextPlayer.mentalCondition || player.mentalConditionMax !== nextPlayer.mentalConditionMax) categories.add('mental');
  if (player.physicalCondition !== nextPlayer.physicalCondition || player.physicalConditionMax !== nextPlayer.physicalConditionMax) categories.add('physical');

  if (categories.size > 0 && actionLog) {
    const catArray = Array.from(categories);
    if (Array.isArray(actionLog)) {
      actionLog = actionLog.map(e => ({ ...e, categories: e.categories ? Array.from(new Set([...e.categories, ...catArray])) : catArray }));
    } else {
      actionLog = { ...actionLog, categories: actionLog.categories ? Array.from(new Set([...actionLog.categories, ...catArray])) : catArray };
    }
  }

  return {
    updatedPlayer: nextPlayer,
    actionLog,
    updatedPawnShopItemsForSale,
    ...(updatedDebugQueue !== undefined ? { updatedDebugQueue } : {}),
    outEngineDecisions
  };
}
