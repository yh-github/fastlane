import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

export function BankTransactionDialog({
  mode,
  playerCash,
  playerSavings,
  onConfirm,
  onClose
}: {
  mode: 'deposit' | 'withdraw';
  playerCash: number;
  playerSavings: number;
  onConfirm: (amount: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [amountInput,setAmountInput] = useState<string>('50');

  const isDeposit = mode === 'deposit';
  const maxAvailable = isDeposit ? playerCash : playerSavings;
  const amount = Math.max(0, parseInt(amountInput, 10) || 0);

  const canConfirm = amount > 0 && amount <= maxAvailable;

  let validationError = '';
  if (amount <= 0) {
    validationError = t('bank.amountZero', { defaultValue: 'Please enter an amount greater than zero.' });
  } else if (amount > maxAvailable) {
    validationError = isDeposit
      ? t('bank.amountOverCash', { cash: playerCash, defaultValue: `Amount exceeds available cash ($${playerCash}).` })
      : t('bank.amountOverSavings', { savings: playerSavings, defaultValue: `Amount exceeds bank savings ($${playerSavings}).` });
  }

  const updatedCash = isDeposit ? playerCash - amount : playerCash + amount;
  const updatedSavings = isDeposit ? playerSavings + amount : playerSavings - amount;

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', background: 'var(--panel-bg, #13132c)', backdropFilter: 'blur(15px)', color: '#fff', padding: '24px', border: `1px solid ${isDeposit ? '#2ecc71' : '#3498db'}`, borderRadius: '12px', boxShadow: `0 10px 30px rgba(0,0,0,0.8), 0 0 10px ${isDeposit ? 'rgba(46,204,113,0.5)' : 'rgba(52,152,219,0.5)'}`, zIndex: 10000, maxWidth: '420px', width: '90%', textAlign: 'center' }}>
      <h3 style={{ margin: '0 0 10px 0', color: isDeposit ? '#2ecc71' : '#3498db' }}>
        {isDeposit
          ? `🏦 ${t('bank.depositTitle', { defaultValue: 'Deposit Money into Savings' })}`
          : `🏧 ${t('bank.withdrawTitle', { defaultValue: 'Withdraw Savings to Cash' })}`}
      </h3>

      <div style={{ fontSize: '13px', color: '#ccc', marginBottom: '15px' }}>
        {t('bank.currentCash', { defaultValue: 'Current Cash:' })} <strong>${playerCash}</strong> | {t('bank.savings', { defaultValue: 'Savings:' })} <strong>${playerSavings}</strong>
      </div>

      <div style={{ background: 'rgba(0,0,0,0.4)', padding: '15px', borderRadius: '8px', marginBottom: '15px', textAlign: 'start' }}>
        <label style={{ display: 'block', fontSize: '12px', color: '#aaa', marginBottom: '6px' }}>
          {t('bank.exactAmount', { defaultValue: 'Exact Amount ($):' })}
        </label>
        <input 
          type="number"
          min="1"
          max={maxAvailable}
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          style={{ width: '100%', padding: '8px', background: '#222', color: '#fff', border: '1px solid #555', borderRadius: '4px', boxSizing: 'border-box', marginBottom: '10px' }}
          placeholder={t('bank.enterAmount', { defaultValue: 'Enter amount...' })}
        />

        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            type="button"
            onClick={() => setAmountInput('50')}
            style={{ flex: 1, padding: '4px 8px', fontSize: '11px', background: '#333', color: '#fff', border: '1px solid #555', borderRadius: '4px', cursor: 'pointer' }}
          >
            $50
          </button>
          <button 
            type="button"
            onClick={() => setAmountInput('100')}
            style={{ flex: 1, padding: '4px 8px', fontSize: '11px', background: '#333', color: '#fff', border: '1px solid #555', borderRadius: '4px', cursor: 'pointer' }}
          >
            $100
          </button>
          <button 
            type="button"
            onClick={() => setAmountInput(String(maxAvailable))}
            style={{ flex: 1, padding: '4px 8px', fontSize: '11px', background: '#4aa', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}
          >
            {t('bank.max', { defaultValue: 'Max' })} (${maxAvailable})
          </button>
        </div>
      </div>

      <div style={{ textAlign: 'start', background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '6px', marginBottom: '15px', fontSize: '12px', lineHeight: '1.6' }}>
        <div><strong>{t('bank.cashAfter', { defaultValue: 'Cash After Transaction:' })}</strong> ${Math.max(0, updatedCash)}</div>
        <div>🏦 <strong>{t('bank.savingsAfter', { defaultValue: 'Savings After Transaction:' })}</strong> ${Math.max(0, updatedSavings)}</div>
        {!isDeposit && (
          <div style={{ fontSize: '11px', color: '#e67e22', marginTop: '4px' }}>
            ℹ️ {t('bank.earlyWithdrawalNote', { defaultValue: 'Early withdrawal fees apply if specified by rules.' })}
          </div>
        )}
      </div>

      {validationError && (
        <div style={{ fontSize: '12px', color: '#e74c3c', marginBottom: '15px', fontWeight: 'bold' }}>
          ⚠️ {validationError}
        </div>
      )}

      <div style={{ display: 'flex', gap: '10px' }}>
        <button 
          onClick={() => onConfirm(amount)}
          disabled={!canConfirm}
          style={{ flex: 1, padding: '10px', background: canConfirm ? (isDeposit ? '#2ecc71' : '#3498db') : '#555', color: canConfirm ? (isDeposit ? '#000' : '#fff') : '#888', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: canConfirm ? 'pointer' : 'not-allowed' }}
        >
          {isDeposit
            ? t('bank.confirmDeposit', { amount, defaultValue: `Confirm Deposit ($${amount})` })
            : t('bank.confirmWithdraw', { amount, defaultValue: `Confirm Withdraw ($${amount})` })}
        </button>
        <button 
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
