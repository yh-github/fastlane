import type { PlayerState } from '../gameState';
import type { ReducerContext, ActionHandlerResult } from './types';
import type { ReplayContext } from '../replayTypes';
import { calcUsedSpace, calcMovingFee, calcLandlordStanding } from '../statMath';
import { calcEconomyPrice } from '../economyEngine';
import { resolveDecision } from '../replayTypes';
import { applyHappinessChange, applyMentalChange } from '../statEffects';
import { spendHours, canAffordAction } from '../timeManager';

export function handleRentTransactionAction(
  player: PlayerState,
  action: { type: 'rent_transaction'; amount: number },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  if (action.amount <= 0) {
    return { nextPlayer, actionLog: { key: 'action.error.notEnoughMoneyRent' } };
  }
  if (nextPlayer.money >= action.amount) {
    nextPlayer.money -= action.amount;
    nextPlayer.rentDebt = 0;
    nextPlayer.turnFlags.rentPaidThisTurn = true;
    nextPlayer.rentPaymentsMade = (nextPlayer.rentPaymentsMade || 0) + 1;
    nextPlayer.rentPaymentsAtCurrentRate = (nextPlayer.rentPaymentsAtCurrentRate || 0) + 1;
    // Actually extend the rentPaidUntilWeek counter
    if (nextPlayer.rentPaidUntilWeek <= context.turn) {
      // If they were behind, paying resets them to end of current month
      nextPlayer.rentPaidUntilWeek = context.turn + 4;
    } else {
      nextPlayer.rentPaidUntilWeek += 4;
    }
    actionLog = { key: 'action.rent.paid', params: { amount: action.amount } };
  } else {
    actionLog = { key: 'action.error.notEnoughMoneyRent' };
  }

  return { nextPlayer, actionLog };
}

export function handleMoveApartmentAction(
  player: PlayerState,
  action: { type: 'move_apartment'; housingId: string; cost: number },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  const housingDef = context.campaign.housing.find(h => h.id === action.housingId);
  if (housingDef) {
    if (nextPlayer.currentHousingId === housingDef.id) {
      actionLog = { key: 'action.rent.alreadyLiveHere', params: { name: housingDef.name } };
    } else {
      if (context.rules.spaceCapping) {
        const durablesSpace = calcUsedSpace(nextPlayer, context.campaign, false);
        const targetCap = housingDef.spaceCap ?? 999999;
        if (durablesSpace > targetCap) {
          actionLog = { key: 'action.error.notEnoughSpaceMove', params: { targetName: housingDef.name } };
          return { nextPlayer, actionLog };
        }
      }
      const movingFee = context.rules.trackMess ? calcMovingFee(nextPlayer.mess || 0, nextPlayer.inventory.appliances.length, context.campaign.config.economyRules) : 0;
      const totalCost = action.cost + movingFee;
      if (nextPlayer.money >= totalCost) {
        nextPlayer.money -= totalCost;
        nextPlayer.currentHousingId = housingDef.id;
        nextPlayer.currentRentPrice = action.cost;
        nextPlayer.rentPaidUntilWeek = context.turn + 4; // Pay for a month
        nextPlayer.rentExtensionActive = false;
        nextPlayer.turnFlags.rentPaidThisTurn = true;
        nextPlayer.rentPaymentsMade = (nextPlayer.rentPaymentsMade || 0) + 1;
        nextPlayer.rentPaymentsAtCurrentRate = 1;
        if (context.rules.trackMess) {
          nextPlayer.mess = 3 + nextPlayer.inventory.appliances.length;
        }
        actionLog = { key: 'action.rent.moved', params: { name: housingDef.name, cost: totalCost } };
      } else {
        actionLog = { key: 'action.error.notEnoughMoneyMove', params: { name: housingDef.name } };
      }
    }
  }

  return { nextPlayer, actionLog };
}

export function handlePayRentAdvanceAction(
  player: PlayerState,
  action: { type: 'pay_rent_advance'; amount: number }
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  if (action.amount <= 0) {
    return { nextPlayer, actionLog: { key: 'action.error.notEnoughMoneyRentAdvance' } };
  }
  if (nextPlayer.money >= action.amount) {
    nextPlayer.money -= action.amount;
    nextPlayer.rentPaidUntilWeek += 4;
    nextPlayer.rentExtensionActive = false;
    nextPlayer.turnFlags.rentPaidThisTurn = true;
    nextPlayer.rentPaymentsMade = (nextPlayer.rentPaymentsMade || 0) + 1;
    nextPlayer.rentPaymentsAtCurrentRate = (nextPlayer.rentPaymentsAtCurrentRate || 0) + 1;
    actionLog = { key: 'action.rent.advancePaid', params: { amount: action.amount } };
  } else {
    actionLog = { key: 'action.error.notEnoughMoneyRentAdvance' };
  }

  return { nextPlayer, actionLog };
}

export function handleAskRentExtensionAction(
  player: PlayerState,
  _action: { type: 'ask_rent_extension' },
  context: ReducerContext,
  replayContext: ReplayContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  if (nextPlayer.rentPaidUntilWeek > context.turn + 1) {
    actionLog = { key: 'rentOffice.notNeeded' };
    return { nextPlayer, actionLog };
  }
  if (nextPlayer.rentExtensionActive || nextPlayer.turnFlags.askedForExtension) {
    actionLog = { key: 'action.rent.alreadyGranted' };
    return { nextPlayer, actionLog };
  }
  if (nextPlayer.rentExtensionsDeniedPermanently) {
    actionLog = { key: 'action.rent.extensionDenied' };
    return { nextPlayer, actionLog };
  }
  nextPlayer.turnFlags.askedForExtension = true;
  nextPlayer.rentExtensionsAsked = (nextPlayer.rentExtensionsAsked || 0) + 1;
  let approved = false;
  if (nextPlayer.rentExtensionsReceived === 0) {
    approved = true;
  } else {
    const baseChance = Math.max(25, 100 - (nextPlayer.rentExtensionsReceived * 25));
    const messPenalty = context.rules.trackMess ? (nextPlayer.mess || 0) : 0;
    const chance = Math.max(1, baseChance - messPenalty);
    const roll = resolveDecision(replayContext, `rent_extension_roll`, () => Math.floor(context.rng.next() * 100));
    if (roll < chance) {
      approved = true;
    }
  }

  if (approved) {
    nextPlayer.rentExtensionsReceived += 1;
    nextPlayer.rentExtensionActive = true;
    nextPlayer = applyHappinessChange(nextPlayer, 1, 'rent_extension_approved', context.rules, context.campaign.config.statRules);
    actionLog = { key: 'action.rent.extensionApproved' };
  } else {
    if (!nextPlayer.turnFlags.rentExtensionRefusedThisTurn) {
      nextPlayer = applyHappinessChange(nextPlayer, -1, 'rent_extension_denied', context.rules, context.campaign.config.statRules);
      nextPlayer.turnFlags.rentExtensionRefusedThisTurn = true;
    }
    actionLog = { key: 'action.rent.extensionDenied' };
  }

  return { nextPlayer, actionLog };
}

export function handleRenegotiateRentAction(
  player: PlayerState,
  _action: { type: 'renegotiate_rent' },
  context: ReducerContext,
  replayContext?: ReplayContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  const currentHousing = context.campaign.housing.find(h => h.id === nextPlayer.currentHousingId);
  if (!currentHousing) {
    return { nextPlayer, actionLog: { key: 'action.rent.noLease' } };
  }

  const marketRent = calcEconomyPrice(currentHousing.baseRent, context.economicIndex);
  const currentRent = nextPlayer.currentRentPrice;

  if (marketRent >= currentRent) {
    actionLog = { key: 'action.rent.renegotiateNotCheaper', params: { marketRent, currentRent } };
    return { nextPlayer, actionLog };
  }

  if ((nextPlayer.rentPaymentsAtCurrentRate || 0) < 1) {
    actionLog = { key: 'action.rent.mustPayFirst' };
    return { nextPlayer, actionLog };
  }

  if (!canAffordAction(nextPlayer, 1, true)) {
    actionLog = { key: 'action.error.notEnoughHours' };
    return { nextPlayer, actionLog };
  }

  // Costs 1 hour
  nextPlayer = spendHours(nextPlayer, 1);

  const curMental = nextPlayer.mentalCondition ?? 50;
  const curSocial = nextPlayer.social ?? 20;

  // Costs 2 Mental Condition upfront
  nextPlayer = applyMentalChange(nextPlayer, -2, context.campaign?.config?.statRules);

  // Asking lowers standing whether you get it or not
  nextPlayer.rentRenegotiationsAsked = (nextPlayer.rentRenegotiationsAsked || 0) + 1;

  // Mistake checks for renegotiating rent
  let mentalMistake = false;
  let socialMistake = false;

  const effectiveReplay: ReplayContext = replayContext ?? {
    inDecisions: context.engineDecisions || [],
    outDecisions: []
  };
  const actionCount = nextPlayer.rentRenegotiationsAsked;

  if (context.rules.usePhysicalMentalConditions && curMental < 10) {
    const mentalChance = (10 - curMental) * 0.025;
    mentalMistake = resolveDecision(
      effectiveReplay,
      `renegotiate_mental_mistake_${nextPlayer.id}_${actionCount}`,
      () => context.rng.next() < mentalChance
    );
  }

  if (context.rules.trackSocial && curSocial < 10) {
    const socialChance = (10 - curSocial) * 0.0125;
    socialMistake = resolveDecision(
      effectiveReplay,
      `renegotiate_social_mistake_${nextPlayer.id}_${actionCount}`,
      () => context.rng.next() < socialChance
    );
  }

  if (mentalMistake || socialMistake) {
    if (mentalMistake) {
      nextPlayer.resilienceBonus = (nextPlayer.resilienceBonus || 0) - 1;
      nextPlayer.mentalConditionMax = Math.max(1, (nextPlayer.mentalConditionMax ?? 50) - 1);
      nextPlayer.mentalCondition = Math.min(nextPlayer.mentalConditionMax, nextPlayer.mentalCondition ?? 50);
    }
    if (socialMistake) {
      nextPlayer.social = Math.max(1, (nextPlayer.social || 1) - 1);
    }
    const mistakeTypes = [mentalMistake ? 'Mental' : null, socialMistake ? 'Social' : null].filter(Boolean).join(' & ');
    actionLog = { key: 'action.rent.renegotiateMistake', params: { type: mistakeTypes, currentRent } };
    return { nextPlayer, actionLog };
  }

  const { standing } = calcLandlordStanding(nextPlayer, context.rules, context.turn, context.campaign?.jobs);

  if (standing >= 50) {
    // Full reduction to market price; gain 1 mental (net -1)
    nextPlayer.currentRentPrice = marketRent;
    nextPlayer.rentPaymentsAtCurrentRate = 0;
    nextPlayer = applyMentalChange(nextPlayer, 1, context.campaign?.config?.statRules);
    actionLog = { key: 'action.rent.renegotiateApproved', params: { newRent: marketRent, oldRent: currentRent, standing } };
  } else if (standing >= 35) {
    // Partial compromise; gain 1 mental (net -1)
    const compromiseRent = currentRent - Math.floor((currentRent - marketRent) * 0.5);
    nextPlayer.currentRentPrice = compromiseRent;
    nextPlayer.rentPaymentsAtCurrentRate = 0;
    nextPlayer = applyMentalChange(nextPlayer, 1, context.campaign?.config?.statRules);
    actionLog = { key: 'action.rent.renegotiateCompromise', params: { newRent: compromiseRent, oldRent: currentRent, standing } };
  } else {
    // Refused; lose 1 more mental (net -3)
    nextPlayer = applyMentalChange(nextPlayer, -1, context.campaign?.config?.statRules);
    actionLog = { key: 'action.rent.renegotiateDenied', params: { standing, currentRent } };
  }

  return { nextPlayer, actionLog };
}

