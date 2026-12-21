import { describe, it, expect } from 'vitest';
import {
  handleBankTransactionAction,
  handleOpenBrokerAction,
  handleBuyStockAction,
  handleSellStockAction,
  handleTakeLoanAction,
  calcLoanPaymentDetails,
  calcLoanPaymentBreakdown,
  handlePayLoanAction,
} from './financeActions';
import { createMockCampaign, createTestPlayer } from '../testFactories';
import { Random } from '../../utils/rng';
import type { ReducerContext } from './types';

function makeContext(overrides?: Partial<ReducerContext>): ReducerContext {
  const campaign = createMockCampaign();
  return {
    campaign,
    rules: { ...campaign.config.gameRules } as any,
    turn: 2,
    economicIndex: 0,
    rng: new Random(1),
    state: {} as any,
    ...overrides,
  };
}

describe('financeActions', () => {
  describe('handleBankTransactionAction', () => {
    it('deposits and withdraws valid amounts and rejects insufficient funds', () => {
      const campaign = createMockCampaign();
      const player = createTestPlayer({ money: 200, bankSavings: 100 }, campaign);

      const depOk = handleBankTransactionAction(player, { type: 'bank_transaction', amount: 150 });
      expect(depOk.nextPlayer.money).toBe(50);
      expect(depOk.nextPlayer.bankSavings).toBe(250);
      expect(depOk.actionLog).toMatchObject({ key: 'action.bank.deposit', params: { amount: 150 } });

      const depFail = handleBankTransactionAction(player, { type: 'bank_transaction', amount: 500 });
      expect(depFail.nextPlayer.money).toBe(200);
      expect(depFail.nextPlayer.bankSavings).toBe(100);
      expect(depFail.actionLog).toMatchObject({ key: 'action.error.notEnoughMoneyDeposit' });

      const wdOk = handleBankTransactionAction(player, { type: 'bank_transaction', amount: -80 });
      expect(wdOk.nextPlayer.money).toBe(280);
      expect(wdOk.nextPlayer.bankSavings).toBe(20);
      expect(wdOk.actionLog).toMatchObject({ key: 'action.bank.withdraw', params: { amount: 80 } });

      const wdFail = handleBankTransactionAction(player, { type: 'bank_transaction', amount: -250 });
      expect(wdFail.nextPlayer.money).toBe(200);
      expect(wdFail.nextPlayer.bankSavings).toBe(100);
      expect(wdFail.actionLog).toMatchObject({ key: 'action.error.notEnoughSavings' });
    });
  });

  describe('handleOpenBrokerAction', () => {
    it('spends broker time cost when available and blocks when out of hours', () => {
      const ctx = makeContext();
      const player = createTestPlayer({ hoursRemaining: 10 }, ctx.campaign);
      const ok = handleOpenBrokerAction(player, { type: 'open_broker' }, ctx);
      expect(ok.actionLog).toMatchObject({ key: 'action.broker.visited' });
      expect(ok.nextPlayer.hoursRemaining).toBe(8);

      const outOfTime = createTestPlayer({ hoursRemaining: 0 }, ctx.campaign);
      const fail = handleOpenBrokerAction(outOfTime, { type: 'open_broker' }, ctx);
      expect(fail.actionLog).toMatchObject({ key: 'action.error.notEnoughTimeBroker' });
      expect(fail.nextPlayer.hoursRemaining).toBe(0);
    });
  });

  describe('handleBuyStockAction & handleSellStockAction guards', () => {
    it('rejects non-positive quantities and negative cost/revenue inputs', () => {
      const campaign = createMockCampaign();
      const baseInv = createTestPlayer({}, campaign).inventory;
      const player = createTestPlayer(
        {
          money: 500,
          inventory: {
            ...baseInv,
            stocks: { tBills: 2, holdings: { acme: 5 } },
          },
        },
        campaign
      );

      // Buy guards
      expect(handleBuyStockAction(player, { type: 'buy_stock', stockId: 'acme', quantity: 0, cost: 10 }).actionLog).toMatchObject({
        key: 'action.error.notEnoughMoneyStock',
      });
      expect(handleBuyStockAction(player, { type: 'buy_stock', stockId: 'acme', quantity: -3, cost: 10 }).actionLog).toMatchObject({
        key: 'action.error.notEnoughMoneyStock',
      });
      const negCost = handleBuyStockAction(player, { type: 'buy_stock', stockId: 'acme', quantity: 1, cost: -50 });
      expect(negCost.actionLog).toMatchObject({ key: 'action.error.notEnoughMoneyStock' });
      expect(negCost.nextPlayer.money).toBe(500);
      expect(negCost.nextPlayer.inventory.stocks.holdings.acme).toBe(5);

      // Sell guards
      expect(handleSellStockAction(player, { type: 'sell_stock', stockId: 'acme', quantity: 0, revenue: 10 }).actionLog).toMatchObject({
        key: 'action.error.notEnoughShares',
      });
      expect(handleSellStockAction(player, { type: 'sell_stock', stockId: 'acme', quantity: -2, revenue: 10 }).actionLog).toMatchObject({
        key: 'action.error.notEnoughShares',
      });
      const negRev = handleSellStockAction(player, { type: 'sell_stock', stockId: 'acme', quantity: 1, revenue: -100 });
      expect(negRev.actionLog).toMatchObject({ key: 'action.error.notEnoughShares' });
      expect(negRev.nextPlayer.money).toBe(500);
      expect(negRev.nextPlayer.inventory.stocks.holdings.acme).toBe(5);

      // Valid T-Bill buy & sell
      const buyTb = handleBuyStockAction(player, { type: 'buy_stock', stockId: 'tbills', quantity: 1, cost: 200 });
      expect(buyTb.nextPlayer.money).toBe(300);
      expect(buyTb.nextPlayer.inventory.stocks.tBills).toBe(3);

      const sellTb = handleSellStockAction(buyTb.nextPlayer, { type: 'sell_stock', stockId: 'tbills', quantity: 2, revenue: 220 });
      expect(sellTb.nextPlayer.money).toBe(520);
      expect(sellTb.nextPlayer.inventory.stocks.tBills).toBe(1);
      expect(sellTb.nextPlayer.hasEarnedIncome).toBe(true);
    });
  });

  describe('handleTakeLoanAction', () => {
    it('blocks when out of time and refuses loan when player has no income/collateral', () => {
      const ctx = makeContext();
      const noTime = createTestPlayer({ hoursRemaining: 0 }, ctx.campaign);
      expect(handleTakeLoanAction(noTime, { type: 'take_loan' }, ctx).actionLog).toMatchObject({
        key: 'action.error.notEnoughTimeLoan',
      });

      const ineligible = createTestPlayer({ hoursRemaining: 10, currentJobId: null, hasEarnedIncome: false, bankSavings: 0, happiness: 10 }, ctx.campaign);
      const refused = handleTakeLoanAction(ineligible, { type: 'take_loan' }, ctx);
      expect(refused.actionLog).toMatchObject({ key: 'action.loan.refused' });
      expect(refused.nextPlayer.loanDebt).toBe(0);
    });
  });

  describe('calcLoanPaymentDetails, calcLoanPaymentBreakdown & handlePayLoanAction', () => {
    it('returns zeroed details when loanDebt <= 0 and exact debt when below base payment', () => {
      expect(calcLoanPaymentDetails(0)).toMatchObject({ minRequiredPayment: 0, fullPayoffAmount: 0 });
      expect(calcLoanPaymentDetails(-10)).toMatchObject({ minRequiredPayment: 0, fullPayoffAmount: 0 });
      expect(calcLoanPaymentDetails(30)).toMatchObject({ minRequiredPayment: 30, fullPayoffAmount: 30 });
    });

    it('scales minRequiredPayment to 20% rounded up to $10 in advanced mode', () => {
      const classic = calcLoanPaymentDetails(500, { versionClass: 'classic' });
      expect(classic.minRequiredPayment).toBe(50);
      expect(classic.fullPayoffAmount).toBe(556); // 500 + round(500 * 5/45)

      const advanced = calcLoanPaymentDetails(500, { versionClass: 'advanced' });
      expect(advanced.minRequiredPayment).toBe(100);
      expect(advanced.fullPayoffAmount).toBe(556);
    });

    it('computes breakdown for zero/negative payment, standard installment, custom payment, and full payoff', () => {
      const details = calcLoanPaymentDetails(200, { versionClass: 'classic' });

      expect(calcLoanPaymentBreakdown(200, 0, details)).toMatchObject({
        payment: 0,
        principalApplied: 0,
        interestFee: 0,
        remainingDebt: 200,
        meetsMinimum: false,
      });
      expect(calcLoanPaymentBreakdown(200, -50, details)).toMatchObject({
        payment: 0,
        remainingDebt: 200,
        meetsMinimum: false,
      });

      // Exact base payment ($50 -> $45 principal, $5 interest)
      expect(calcLoanPaymentBreakdown(200, 50, details)).toEqual({
        payment: 50,
        principalApplied: 45,
        interestFee: 5,
        remainingDebt: 155,
        meetsMinimum: true,
      });

      // Full payoff (clamped if overpaid)
      expect(calcLoanPaymentBreakdown(200, 9999, details)).toEqual({
        payment: details.fullPayoffAmount,
        principalApplied: 200,
        interestFee: details.fullPayoffAmount - 200,
        remainingDebt: 0,
        meetsMinimum: true,
      });
    });

    it('guards handlePayLoanAction for no loan, below minimum, insufficient cash, installment, and payoff', () => {
      const ctx = makeContext();

      const debtFree = createTestPlayer({ loanDebt: 0, money: 500 }, ctx.campaign);
      expect(handlePayLoanAction(debtFree, { type: 'pay_loan' }, ctx).actionLog).toMatchObject({ key: 'action.error.noLoan' });

      const debtor = createTestPlayer({ loanDebt: 200, money: 500, loanPaymentDeadline: 4 }, ctx.campaign);
      expect(handlePayLoanAction(debtor, { type: 'pay_loan', amount: 20 }, ctx).actionLog).toMatchObject({
        key: 'action.error.belowMinLoanPayment',
        params: { min: 50 },
      });

      const brokeDebtor = createTestPlayer({ loanDebt: 200, money: 10 }, ctx.campaign);
      expect(handlePayLoanAction(brokeDebtor, { type: 'pay_loan', amount: 50 }, ctx).actionLog).toMatchObject({
        key: 'action.error.notEnoughMoneyPayment',
      });

      const paidInstallment = handlePayLoanAction(debtor, { type: 'pay_loan', amount: 50 }, ctx);
      expect(paidInstallment.actionLog).toMatchObject({
        key: 'action.loan.paidInstallment',
        params: { payment: 50, principal: 45, interest: 5 },
      });
      expect(paidInstallment.nextPlayer.money).toBe(450);
      expect(paidInstallment.nextPlayer.loanDebt).toBe(155);
      expect(paidInstallment.nextPlayer.turnFlags.loanPaidThisTurn).toBe(true);

      const fullDetails = calcLoanPaymentDetails(200, ctx.rules, ctx.campaign.config.economyRules);
      const paidOff = handlePayLoanAction(debtor, { type: 'pay_loan', amount: fullDetails.fullPayoffAmount }, ctx);
      expect(paidOff.actionLog).toMatchObject({
        key: 'action.loan.paidOff',
        params: { amount: fullDetails.fullPayoffAmount },
      });
      expect(paidOff.nextPlayer.loanDebt).toBe(0);
      expect(paidOff.nextPlayer.loanPaymentDeadline).toBe(0);
    });
  });
});
