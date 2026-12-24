import type { PlayerState } from '../gameState';
import { quoteStock, type StockQuote } from '../quotes';
import type { ReducerContext, ActionHandlerResult } from './types';
import { requireConfig } from '../rules';
import { spendHours, canAffordAction } from '../timeManager';
import { applyHappinessChange } from '../statEffects';
import { calcLoanAssessment, calcInitialLoanDeadline, calcAdvancedLoanDeadline } from '../statMath';

export function handleBankTransactionAction(
  player: PlayerState,
  action: { type: 'bank_transaction'; amount: number },
  context?: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  // Script 204 moves whatever there is when it is less than the amount asked for
  const movesTheRest = Boolean(context?.rules.exactSierraRules);
  const limitTo = (available: number, asked: number) => (movesTheRest && available > 0 ? Math.min(available, asked) : asked);

  if (action.amount > 0) { // Deposit
    const amount = limitTo(nextPlayer.money, action.amount);
    if (nextPlayer.money >= amount) {
      nextPlayer.money -= amount;
      nextPlayer.bankSavings += amount;
      actionLog = { key: 'action.bank.deposit', params: { amount } };
    } else {
      actionLog = { key: 'action.error.notEnoughMoneyDeposit' };
    }
  } else { // Withdraw
    const absAmount = limitTo(nextPlayer.bankSavings, Math.abs(action.amount));
    if (nextPlayer.bankSavings >= absAmount) {
      nextPlayer.bankSavings -= absAmount;
      nextPlayer.money += absAmount;
      actionLog = { key: 'action.bank.withdraw', params: { amount: absAmount } };
    } else {
      actionLog = { key: 'action.error.notEnoughSavings' };
    }
  }

  return { nextPlayer, actionLog };
}

export function handleOpenBrokerAction(
  player: PlayerState,
  _action: { type: 'open_broker' },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  const timeCost = requireConfig(context.campaign.config.timeRules?.brokerCost, 'timeRules.brokerCost');
  const isExact = Boolean(context.rules.exactSierraRules);
  if (!canAffordAction(nextPlayer, timeCost, !isExact)) {
    actionLog = { key: 'action.error.notEnoughTimeBroker' };
    return { nextPlayer, actionLog };
  }
  // Script 204 charges for the broker once per visit to the bank
  if (!(isExact && nextPlayer.turnFlags.metBrokerThisVisit)) nextPlayer = spendHours(nextPlayer, timeCost);
  if (isExact) nextPlayer.turnFlags = { ...nextPlayer.turnFlags, metBrokerThisVisit: true };
  actionLog = { key: 'action.broker.visited' };

  return { nextPlayer, actionLog };
}

function getOwnedShares(player: PlayerState, stockId: string): number {
  return stockId === 'tbills'
    ? player.inventory.stocks.tBills
    : (player.inventory.stocks.holdings[stockId] || 0);
}

function setOwnedShares(player: PlayerState, stockId: string, shares: number): void {
  if (stockId === 'tbills') {
    player.inventory.stocks.tBills = shares;
  } else {
    player.inventory.stocks.holdings[stockId] = shares;
  }
}

function quoteTradedStock(stockId: string, context: ReducerContext): StockQuote | null {
  const stock = context.campaign.stocks.find(s => s.id === stockId);
  return stock ? quoteStock(stock, { ...context, economySimulation: context.state.economySimulation }) : null;
}

function isWholeShareCount(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity > 0;
}

export function handleBuyStockAction(
  player: PlayerState,
  action: { type: 'buy_stock'; stockId: string; quantity: number },
  context: ReducerContext
): ActionHandlerResult {
  const nextPlayer = structuredClone(player);
  const { stockId, quantity } = action;
  const quote = quoteTradedStock(stockId, context);

  if (!quote) {
    return { nextPlayer, actionLog: { key: 'action.error.actionUnavailable' } };
  }
  const cost = quote.price * quantity;
  if (!isWholeShareCount(quantity) || nextPlayer.money < cost) {
    return { nextPlayer, actionLog: { key: 'action.error.notEnoughMoneyStock' } };
  }

  nextPlayer.money -= cost;
  setOwnedShares(nextPlayer, stockId, getOwnedShares(nextPlayer, stockId) + quantity);
  return { nextPlayer, actionLog: { key: 'action.broker.buy', params: { quantity, stockId } } };
}

export function handleSellStockAction(
  player: PlayerState,
  action: { type: 'sell_stock'; stockId: string; quantity: number },
  context: ReducerContext
): ActionHandlerResult {
  const nextPlayer = structuredClone(player);
  const { stockId, quantity } = action;
  const quote = quoteTradedStock(stockId, context);

  if (!quote) {
    return { nextPlayer, actionLog: { key: 'action.error.actionUnavailable' } };
  }
  const owned = getOwnedShares(nextPlayer, stockId);
  if (!isWholeShareCount(quantity) || owned < quantity) {
    return { nextPlayer, actionLog: { key: 'action.error.notEnoughShares' } };
  }

  setOwnedShares(nextPlayer, stockId, owned - quantity);
  nextPlayer.money += quote.netSellPrice * quantity;
  nextPlayer.hasEarnedIncome = true;
  return { nextPlayer, actionLog: { key: 'action.broker.sell', params: { quantity, stockId } } };
}

export function handleTakeLoanAction(
  player: PlayerState,
  action: { type: 'take_loan'; decline?: boolean },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  const timeCost = requireConfig(context.campaign.config.timeRules?.loanCost, 'timeRules.loanCost');
  const isExact = Boolean(context.rules.exactSierraRules);
  if (!canAffordAction(nextPlayer, timeCost, !isExact)) {
    actionLog = { key: 'action.error.notEnoughTimeLoan' };
    return { nextPlayer, actionLog };
  }
  nextPlayer = spendHours(nextPlayer, timeCost);

  const assessment = calcLoanAssessment(nextPlayer, context.campaign, context.turn, context.rules, {
    economicIndex: context.economicIndex,
    economySimulation: context.state?.economySimulation
  });

  if (!assessment.eligible || assessment.estimatedAmount <= 0) {
    actionLog = { key: 'action.loan.refused' };
    // Script 204 charges a player without a loan twice
    const penalty = isExact && !nextPlayer.loanDebt ? -2 : -1;
    nextPlayer = applyHappinessChange(nextPlayer, penalty, 'loan_refused', context.rules, context.campaign.config.statRules);
  } else if (action.decline) {
    actionLog = { key: 'action.loan.declined' };
  } else {
    const loanSize = assessment.estimatedAmount;
    if ((nextPlayer.loanDebt || 0) === 0) {
      nextPlayer.loanPaymentDeadline = calcInitialLoanDeadline(
        context.turn,
        Boolean(context.rules.rollingLoanDeadline)
      );
    }
    nextPlayer.money += loanSize;
    nextPlayer.loanDebt = (nextPlayer.loanDebt || 0) + loanSize;
    nextPlayer = applyHappinessChange(nextPlayer, 5, 'loan_approved', context.rules, context.campaign.config.statRules);
    actionLog = { key: 'action.loan.approved', params: { loanSize } };
  }

  return { nextPlayer, actionLog };
}

export interface LoanPaymentDetails {
  minRequiredPayment: number;
  fullPayoffAmount: number;
  basePaymentAmount: number;
  interestRate: number;
}

export interface LoanPaymentBreakdown {
  payment: number;
  principalApplied: number;
  interestFee: number;
  remainingDebt: number;
  meetsMinimum: boolean;
}

export function calcLoanPaymentDetails(
  loanDebt: number,
  rules?: { versionClass?: string },
  economyRules?: { loanPaymentAmount?: number; loanPrincipalAmount?: number; loanInterestAmount?: number }
): LoanPaymentDetails {
  const baseAmount = economyRules?.loanPaymentAmount ?? 50;
  const baseInterest = economyRules?.loanInterestAmount ?? 5;
  const basePrincipal = economyRules?.loanPrincipalAmount ?? Math.max(1, baseAmount - baseInterest);
  const interestRate = baseAmount > 0 ? baseInterest / baseAmount : 0.1;

  if (loanDebt <= 0) {
    return {
      minRequiredPayment: 0,
      fullPayoffAmount: 0,
      basePaymentAmount: baseAmount,
      interestRate
    };
  }

  if (loanDebt < baseAmount) {
    return {
      minRequiredPayment: loanDebt,
      fullPayoffAmount: loanDebt,
      basePaymentAmount: baseAmount,
      interestRate
    };
  }

  const fullInterest = Math.round(loanDebt * (baseInterest / basePrincipal));
  const fullPayoffAmount = loanDebt + fullInterest;
  const isAdvanced = rules?.versionClass === 'advanced';
  const computedMin = isAdvanced
    ? Math.max(baseAmount, Math.ceil((loanDebt * 0.20) / 10) * 10)
    : baseAmount;

  return {
    minRequiredPayment: Math.min(fullPayoffAmount, computedMin),
    fullPayoffAmount,
    basePaymentAmount: baseAmount,
    interestRate
  };
}

export function calcLoanPaymentBreakdown(
  loanDebt: number,
  paymentAmount: number,
  details: LoanPaymentDetails,
  economyRules?: { loanPaymentAmount?: number; loanPrincipalAmount?: number; loanInterestAmount?: number }
): LoanPaymentBreakdown {
  if (loanDebt <= 0 || paymentAmount <= 0) {
    return {
      payment: 0,
      principalApplied: 0,
      interestFee: 0,
      remainingDebt: Math.max(0, loanDebt),
      meetsMinimum: false
    };
  }

  const clampedPayment = Math.min(Math.floor(paymentAmount), details.fullPayoffAmount);
  const baseAmount = economyRules?.loanPaymentAmount ?? details.basePaymentAmount;
  const basePrincipal = economyRules?.loanPrincipalAmount ?? 45;
  const baseInterest = economyRules?.loanInterestAmount ?? 5;

  let interestFee: number;
  let principalApplied: number;
  let remainingDebt: number;

  if (clampedPayment >= details.fullPayoffAmount) {
    principalApplied = loanDebt;
    interestFee = clampedPayment - loanDebt;
    remainingDebt = 0;
  } else if (clampedPayment === baseAmount) {
    interestFee = baseInterest;
    principalApplied = Math.min(loanDebt, basePrincipal);
    remainingDebt = Math.max(0, loanDebt - principalApplied);
  } else {
    interestFee = Math.round(clampedPayment * details.interestRate);
    principalApplied = Math.min(loanDebt, Math.max(1, clampedPayment - interestFee));
    remainingDebt = Math.max(0, loanDebt - principalApplied);
  }

  return {
    payment: clampedPayment,
    principalApplied,
    interestFee,
    remainingDebt,
    meetsMinimum: clampedPayment >= details.minRequiredPayment
  };
}

export function handlePayLoanAction(
  player: PlayerState,
  action: { type: 'pay_loan'; amount?: number },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  if ((nextPlayer.loanDebt || 0) > 0) {
    const economyRules = context.campaign.config.economyRules;
    const details = calcLoanPaymentDetails(nextPlayer.loanDebt, context.rules, economyRules);
    const requested = action.amount !== undefined ? Math.floor(action.amount) : details.minRequiredPayment;

    if (requested < details.minRequiredPayment) {
      actionLog = { key: 'action.error.belowMinLoanPayment', params: { min: details.minRequiredPayment } };
      return { nextPlayer, actionLog };
    }

    const breakdown = calcLoanPaymentBreakdown(nextPlayer.loanDebt, requested, details, economyRules);
    if (nextPlayer.money >= breakdown.payment) {
      nextPlayer.money -= breakdown.payment;
      nextPlayer.loanDebt = breakdown.remainingDebt;
      if (!nextPlayer.turnFlags) nextPlayer.turnFlags = {} as any;
      nextPlayer.turnFlags.loanPaidThisTurn = true;
      nextPlayer.turnFlags.loanPayableWarning = false;
      if (context.rules?.exactSierraRules) {
        nextPlayer.loanPaymentCredits = nextPlayer.loanDebt === 0 ? 0 : (nextPlayer.loanPaymentCredits ?? 0) + 1;
      }

      if (nextPlayer.loanDebt === 0) {
        nextPlayer.loanPaymentDeadline = 0;
        actionLog = { key: 'action.loan.paidOff', params: { amount: breakdown.payment } };
      } else {
        nextPlayer.loanPaymentDeadline = calcAdvancedLoanDeadline(
          nextPlayer.loanPaymentDeadline || 0,
          context.turn,
          Boolean(context.rules?.rollingLoanDeadline),
          'payment'
        );
        actionLog = {
          key: 'action.loan.paidInstallment',
          params: {
            payment: breakdown.payment,
            principal: breakdown.principalApplied,
            interest: breakdown.interestFee
          }
        };
      }
    } else {
      actionLog = { key: 'action.error.notEnoughMoneyPayment' };
    }
  } else {
    actionLog = { key: 'action.error.noLoan' };
  }

  return { nextPlayer, actionLog };
}
