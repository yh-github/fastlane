import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { GameRules } from '../../../engine/gameState';
import { calcLoanPaymentDetails, calcLoanPaymentBreakdown } from '../../../engine/actions/financeActions';

export function LoanPaymentDialog({
  loanDebt,
  playerMoney,
  rules,
  economyRules,
  alreadyPaidThisTurn,
  onConfirm,
  onClose
}: {
  loanDebt: number;
  playerMoney: number;
  rules?: GameRules;
  economyRules?: { loanPaymentAmount?: number; loanPrincipalAmount?: number; loanInterestAmount?: number };
  alreadyPaidThisTurn: boolean;
  onConfirm: (amount: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const details = calcLoanPaymentDetails(loanDebt, rules, economyRules);
  const [amountInput, setAmountInput] = useState<string>(String(details.minRequiredPayment));

  const parsedAmount = Math.floor(parseInt(amountInput, 10) || 0);
  const breakdown = calcLoanPaymentBreakdown(loanDebt, parsedAmount, details, economyRules);
  const maxPayable = Math.min(playerMoney, details.fullPayoffAmount);

  const canConfirm = parsedAmount >= details.minRequiredPayment && breakdown.payment > 0 && playerMoney >= breakdown.payment;

  let validationError = '';
  if (parsedAmount <= 0) {
    validationError = t('bank.loanInvalidAmount', { defaultValue: 'Enter a valid loan payment amount.' });
  } else if (parsedAmount < details.minRequiredPayment) {
    validationError = t('bank.loanBelowMin', { min: details.minRequiredPayment, defaultValue: `Minimum payment required to count is $${details.minRequiredPayment}.` });
  } else if (breakdown.payment > playerMoney) {
    validationError = t('bank.notEnoughCash', { cost: breakdown.payment, cash: playerMoney, defaultValue: `Not enough cash (Costs $${breakdown.payment}, you have $${playerMoney}).` });
  }

  const presetAmounts = Array.from(new Set([
    details.minRequiredPayment,
    100,
    250,
    details.fullPayoffAmount
  ].filter(v => v >= details.minRequiredPayment && v <= details.fullPayoffAmount)));

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      data-testid="loan-payment-dialog"
      style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        background: 'var(--panel-bg, #13132c)',
        backdropFilter: 'blur(15px)',
        color: '#fff',
        padding: '24px',
        border: '1px solid #38bdf8',
        borderRadius: '12px',
        boxShadow: '0 10px 30px rgba(0,0,0,0.8), 0 0 10px rgba(56,189,248,0.45)',
        zIndex: 10000,
        maxWidth: '420px',
        width: '90%',
        textAlign: 'center'
      }}
    >
      <h3 style={{ margin: '0 0 8px 0', color: '#38bdf8' }}>💵 {t('bank.loanRepaymentTitle', { defaultValue: 'Custom Loan Repayment' })}</h3>
      <div style={{ fontSize: '13px', color: '#ccc', marginBottom: '12px' }}>
        {t('bank.debtRemaining', { defaultValue: 'Debt Remaining:' })} <strong>${loanDebt}</strong> | {t('bank.availableCash', { defaultValue: 'Available Cash:' })} <strong>${playerMoney}</strong>
      </div>

      <div style={{ fontSize: '12px', color: '#bae6fd', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '8px 10px', borderRadius: '6px', marginBottom: '14px' }}>
        {t('bank.minForCycle', { defaultValue: 'Minimum Required to Satisfy Billing Cycle:' })}<strong>${details.minRequiredPayment}</strong>
        {alreadyPaidThisTurn && <span style={{ color: '#4ade80', marginInlineStart: '6px' }}>(✓ {t('bank.alreadyMet', { defaultValue: 'Already met' })})</span>}
      </div>

      <div style={{ background: 'rgba(0,0,0,0.4)', padding: '14px', borderRadius: '8px', marginBottom: '14px', textAlign: 'start' }}>
        <label htmlFor="loan-payment-input" style={{ display: 'block', fontSize: '12px', color: '#aaa', marginBottom: '6px' }}>
          {t('bank.paymentAmountRange', {
            min: details.minRequiredPayment,
            full: details.fullPayoffAmount,
            defaultValue: `Payment Amount ($) [Min $${details.minRequiredPayment} – Full $${details.fullPayoffAmount}]:`
          })}
        </label>
        <input
          id="loan-payment-input"
          type="number"
          min={details.minRequiredPayment}
          max={details.fullPayoffAmount}
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          style={{ width: '100%', padding: '8px', background: '#222', color: '#fff', border: '1px solid #555', borderRadius: '4px', boxSizing: 'border-box', marginBottom: '10px' }}
          placeholder={t('bank.enterAmount', { defaultValue: 'Enter amount...' })}
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {presetAmounts.map(preset => {
            const isFull = preset === details.fullPayoffAmount;
            const isMin = preset === details.minRequiredPayment;
            return (
              <button
                key={preset}
                type="button"
                data-testid={isFull ? 'btn-loan-preset-full' : isMin ? 'btn-loan-preset-min' : `btn-loan-preset-${preset}`}
                onClick={() => setAmountInput(String(preset))}
                style={{
                  flex: '1 1 auto',
                  padding: '5px 8px',
                  fontSize: '11px',
                  background: isFull ? '#0284c7' : '#333',
                  color: '#fff',
                  border: isFull ? 'none' : '1px solid #555',
                  borderRadius: '4px',
                  fontWeight: isFull || isMin ? 'bold' : 'normal',
                  cursor: 'pointer'
                }}
              >
                {isFull ? `${t('bank.payFull', { defaultValue: 'Pay Full' })} ($${preset})` : isMin ? `${t('bank.min', { defaultValue: 'Min' })} ($${preset})` : `$${preset}`}
              </button>
            );
          })}
          {maxPayable >= details.minRequiredPayment && maxPayable < details.fullPayoffAmount && (
            <button
              type="button"
              data-testid="btn-loan-preset-max"
              onClick={() => setAmountInput(String(maxPayable))}
              style={{
                flex: '1 1 auto',
                padding: '5px 8px',
                fontSize: '11px',
                background: '#4aa',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              {t('bank.maxCash', { defaultValue: 'Max Cash' })} (${maxPayable})
            </button>
          )}
        </div>
      </div>

      <div style={{ textAlign: 'start', background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '6px', marginBottom: '14px', fontSize: '12px', lineHeight: '1.6' }}>
        <div><strong>{t('bank.cashPaid', { defaultValue: 'Cash Paid:' })}</strong> ${breakdown.payment}</div>
        <div><strong>{t('bank.toPrincipal', { defaultValue: 'Applied to Principal:' })}</strong> -${breakdown.principalApplied}</div>
        <div><strong>{t('bank.bankFee', { defaultValue: 'Bank Fee' })} ({Math.round(details.interestRate * 100)}%):</strong> ${breakdown.interestFee}</div>
        <div><strong>{t('bank.debtRemaining', { defaultValue: 'Debt Remaining:' })}</strong> ${breakdown.remainingDebt}</div>
        <div>
          <strong>{t('bank.countsTowardMin', { defaultValue: 'Counts Toward Cycle Minimum:' })}</strong>{' '}
          <span style={{ color: breakdown.meetsMinimum ? '#4ade80' : '#f87171', fontWeight: 'bold' }}>
            {breakdown.meetsMinimum ? `✓ ${t('bank.countsYes', { defaultValue: 'Yes' })}` : `✗ ${t('bank.countsNo', { min: details.minRequiredPayment, defaultValue: `No (Need $${details.minRequiredPayment}+)` })}`}
          </span>
        </div>
      </div>

      {validationError && (
        <div style={{ fontSize: '12px', color: '#e74c3c', marginBottom: '14px', fontWeight: 'bold' }}>
          ⚠️ {validationError}
        </div>
      )}

      <div style={{ display: 'flex', gap: '10px' }}>
        <button
          type="button"
          data-testid="btn-loan-confirm"
          onClick={() => onConfirm(breakdown.payment)}
          disabled={!canConfirm}
          style={{
            flex: 1,
            padding: '10px',
            background: canConfirm ? '#38bdf8' : '#555',
            color: canConfirm ? '#000' : '#888',
            border: 'none',
            borderRadius: '4px',
            fontWeight: 'bold',
            cursor: canConfirm ? 'pointer' : 'not-allowed'
          }}
        >
          {t('bank.confirmPayment', { defaultValue: 'Confirm Payment' })} (${breakdown.payment})
        </button>
        <button
          type="button"
          onClick={onClose}
          style={{ flex: 1, padding: '10px', background: 'transparent', color: '#fff', border: '1px solid #666', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}
        >
          {t('common.cancel', { defaultValue: 'Cancel' })}
        </button>
      </div>
    </div>,
    document.body
  );
}
