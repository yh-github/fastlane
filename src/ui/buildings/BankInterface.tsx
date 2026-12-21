import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { StockDef, CampaignBundle } from '../../engine/dataLoader';
import type { GameRules, EconomySimulationState } from '../../engine/gameState';
import { calcStockPrice } from '../../engine/economyEngine';
import { formatHours, calcLoanAssessment } from '../../engine/statMath';
import { calcLoanPaymentDetails, calcLoanPaymentBreakdown } from '../../engine/actions/financeActions';
import { ActionReasonModal } from './ActionReasonModal';
import type { InteractionProps } from './types';

export function StockTradeDialog({ 
  stock, 
  price, 
  owned, 
  playerMoney, 
  mode, 
  onConfirm, 
  onClose 
}: { 
  stock: StockDef;
  price: number;
  owned: number;
  playerMoney: number;
  mode: 'buy' | 'sell';
  onConfirm: (quantity: number, amount: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [sharesInput, setSharesInput] = useState<string>('1');
  const [cashInput, setCashInput] = useState<string>(String(price));

  const sellFeePercent = stock.sellFeePercent || 0;
  const sellFeePerShare = Math.floor(price * (sellFeePercent / 100));
  const netSellPricePerShare = Math.max(0, price - sellFeePerShare);

  const numShares = Math.max(0, parseInt(sharesInput, 10) || 0);

  const handleSharesChange = (valStr: string) => {
    setSharesInput(valStr);
    const parsed = parseInt(valStr, 10);
    if (!isNaN(parsed) && parsed >= 0) {
      const calculatedCash = mode === 'buy' ? parsed * price : parsed * netSellPricePerShare;
      setCashInput(String(calculatedCash));
    } else {
      setCashInput('');
    }
  };

  const handleCashChange = (valStr: string) => {
    setCashInput(valStr);
    const parsedCash = parseFloat(valStr);
    if (!isNaN(parsedCash) && parsedCash >= 0) {
      const targetPrice = mode === 'buy' ? price : netSellPricePerShare;
      const calculatedShares = targetPrice > 0 ? Math.floor(parsedCash / targetPrice) : 0;
      setSharesInput(String(calculatedShares));
    } else {
      setSharesInput('');
    }
  };

  const isBuy = mode === 'buy';
  const maxShares = isBuy ? (price > 0 ? Math.floor(playerMoney / price) : 0) : owned;
  const totalCost = numShares * price;
  const grossRevenue = numShares * price;
  const totalSellFee = numShares * sellFeePerShare;
  const netRevenue = numShares * netSellPricePerShare;

  const canConfirm = isBuy 
    ? (numShares > 0 && playerMoney >= totalCost)
    : (numShares > 0 && owned >= numShares);

  let validationError = '';
  if (numShares <= 0) {
    validationError = isBuy ? 'Enter a valid share or cash amount to buy.' : 'Enter a valid share or cash amount to sell.';
  } else if (isBuy && totalCost > playerMoney) {
    validationError = `Not enough cash (Costs $${totalCost}, you have $${playerMoney}).`;
  } else if (!isBuy && numShares > owned) {
    validationError = `You cannot sell more shares than you own (You have ${owned} shares).`;
  }

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', background: 'var(--panel-bg, #13132c)', backdropFilter: 'blur(15px)', color: '#fff', padding: '24px', border: `1px solid ${isBuy ? '#2ecc71' : '#e74c3c'}`, borderRadius: '12px', boxShadow: `0 10px 30px rgba(0,0,0,0.8), 0 0 10px ${isBuy ? 'rgba(46,204,113,0.5)' : 'rgba(231,76,60,0.5)'}`, zIndex: 10000, maxWidth: '440px', width: '90%', textAlign: 'center' }}>
      <h3 style={{ margin: '0 0 10px 0', color: isBuy ? '#2ecc71' : '#e74c3c' }}>
        {isBuy ? `📈 Buy ${t(`stock.${stock.id}`, { defaultValue: stock.name })}` : `📉 Sell ${t(`stock.${stock.id}`, { defaultValue: stock.name })}`}
      </h3>

      <div style={{ fontSize: '13px', color: '#ccc', marginBottom: '15px' }}>
        Price: <strong>${price}</strong> / share | {isBuy ? `Available Cash: $${playerMoney}` : `Owned Shares: ${owned}`}
      </div>

      <div style={{ background: 'rgba(0,0,0,0.4)', padding: '15px', borderRadius: '8px', marginBottom: '15px', textAlign: 'start', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div>
          <label htmlFor="stock-shares-input" style={{ display: 'block', fontSize: '12px', color: '#aaa', marginBottom: '4px' }}>
            Quantity of Shares:
          </label>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input 
              id="stock-shares-input"
              type="number"
              min="1"
              max={!isBuy ? owned : (maxShares > 0 ? maxShares : undefined)}
              value={sharesInput}
              onChange={(e) => handleSharesChange(e.target.value)}
              style={{ flex: 1, minWidth: 0, padding: '8px', background: '#222', color: '#fff', border: '1px solid #555', borderRadius: '4px', boxSizing: 'border-box' }}
              placeholder="Shares count..."
            />
            <button
              type="button"
              data-testid="btn-stock-max"
              disabled={maxShares <= 0}
              onClick={() => handleSharesChange(String(maxShares))}
              style={{
                padding: '8px 12px',
                fontSize: '12px',
                fontWeight: 'bold',
                background: maxShares > 0 ? (isBuy ? '#2ecc71' : '#e74c3c') : '#444',
                color: maxShares > 0 ? (isBuy ? '#000' : '#fff') : '#888',
                border: 'none',
                borderRadius: '4px',
                cursor: maxShares > 0 ? 'pointer' : 'not-allowed',
                whiteSpace: 'nowrap'
              }}
            >
              Max ({maxShares})
            </button>
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', color: '#aaa', marginBottom: '4px' }}>
            {isBuy ? 'Total Cash Amount ($):' : 'Estimated Net Cash ($):'}
          </label>
          <input 
            type="number"
            min="0"
            value={cashInput}
            onChange={(e) => handleCashChange(e.target.value)}
            style={{ width: '100%', padding: '8px', background: '#222', color: '#fff', border: '1px solid #555', borderRadius: '4px', boxSizing: 'border-box' }}
            placeholder="$ Amount..."
          />
        </div>
      </div>

      <div style={{ textAlign: 'start', background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '6px', marginBottom: '15px', fontSize: '12px', lineHeight: '1.6' }}>
        {isBuy ? (
          <>
            <div><strong>Total Cost:</strong> ${totalCost}</div>
            <div><strong>Cash Remaining:</strong> ${Math.max(0, playerMoney - totalCost)}</div>
          </>
        ) : (
          <>
            <div><strong>Gross Revenue:</strong> ${grossRevenue}</div>
            {sellFeePercent > 0 && (
              <div style={{ color: '#e74c3c' }}>✂️ <strong>Fee ({sellFeePercent}%):</strong> -${totalSellFee}</div>
            )}
            <div><strong>Net Revenue:</strong> ${netRevenue}</div>
            <div>📈 <strong>Shares Remaining:</strong> {Math.max(0, owned - numShares)}</div>
          </>
        )}
      </div>

      {validationError && (
        <div style={{ fontSize: '12px', color: '#e74c3c', marginBottom: '15px', fontWeight: 'bold' }}>
          ⚠️ {validationError}
        </div>
      )}

      <div style={{ display: 'flex', gap: '10px' }}>
        <button 
          onClick={() => onConfirm(numShares, isBuy ? totalCost : netRevenue)}
          disabled={!canConfirm}
          style={{ flex: 1, padding: '10px', background: canConfirm ? (isBuy ? '#2ecc71' : '#e74c3c') : '#555', color: canConfirm ? (isBuy ? '#000' : '#fff') : '#888', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: canConfirm ? 'pointer' : 'not-allowed' }}
        >
          {isBuy ? `Confirm Buy ($${totalCost})` : `Confirm Sell (+$${netRevenue})`}
        </button>
        <button 
          onClick={onClose}
          style={{ flex: 1, padding: '10px', background: 'transparent', color: '#fff', border: '1px solid #666', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}
        >
          Cancel
        </button>
      </div>
    </div>,
    document.body
  );
}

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
  const [amountInput, setAmountInput] = useState<string>('50');

  const isDeposit = mode === 'deposit';
  const maxAvailable = isDeposit ? playerCash : playerSavings;
  const amount = Math.max(0, parseInt(amountInput, 10) || 0);

  const canConfirm = amount > 0 && amount <= maxAvailable;

  let validationError = '';
  if (amount <= 0) {
    validationError = 'Please enter an amount greater than zero.';
  } else if (amount > maxAvailable) {
    validationError = isDeposit 
      ? `Amount exceeds available cash ($${playerCash}).` 
      : `Amount exceeds bank savings ($${playerSavings}).`;
  }

  const updatedCash = isDeposit ? playerCash - amount : playerCash + amount;
  const updatedSavings = isDeposit ? playerSavings + amount : playerSavings - amount;

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', background: 'var(--panel-bg, #13132c)', backdropFilter: 'blur(15px)', color: '#fff', padding: '24px', border: `1px solid ${isDeposit ? '#2ecc71' : '#3498db'}`, borderRadius: '12px', boxShadow: `0 10px 30px rgba(0,0,0,0.8), 0 0 10px ${isDeposit ? 'rgba(46,204,113,0.5)' : 'rgba(52,152,219,0.5)'}`, zIndex: 10000, maxWidth: '420px', width: '90%', textAlign: 'center' }}>
      <h3 style={{ margin: '0 0 10px 0', color: isDeposit ? '#2ecc71' : '#3498db' }}>
        {isDeposit ? '🏦 Deposit Money into Savings' : '🏧 Withdraw Savings to Cash'}
      </h3>

      <div style={{ fontSize: '13px', color: '#ccc', marginBottom: '15px' }}>
        Current Cash: <strong>${playerCash}</strong> | Savings: <strong>${playerSavings}</strong>
      </div>

      <div style={{ background: 'rgba(0,0,0,0.4)', padding: '15px', borderRadius: '8px', marginBottom: '15px', textAlign: 'start' }}>
        <label style={{ display: 'block', fontSize: '12px', color: '#aaa', marginBottom: '6px' }}>
          Exact Amount ($):
        </label>
        <input 
          type="number"
          min="1"
          max={maxAvailable}
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          style={{ width: '100%', padding: '8px', background: '#222', color: '#fff', border: '1px solid #555', borderRadius: '4px', boxSizing: 'border-box', marginBottom: '10px' }}
          placeholder="Enter amount..."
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
            Max (${maxAvailable})
          </button>
        </div>
      </div>

      <div style={{ textAlign: 'start', background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '6px', marginBottom: '15px', fontSize: '12px', lineHeight: '1.6' }}>
        <div><strong>Cash After Transaction:</strong> ${Math.max(0, updatedCash)}</div>
        <div>🏦 <strong>Savings After Transaction:</strong> ${Math.max(0, updatedSavings)}</div>
        {!isDeposit && (
          <div style={{ fontSize: '11px', color: '#e67e22', marginTop: '4px' }}>
            ℹ️ Early withdrawal fees apply if specified by rules.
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
          {isDeposit ? `Confirm Deposit ($${amount})` : `Confirm Withdraw ($${amount})`}
        </button>
        <button 
          onClick={onClose}
          style={{ flex: 1, padding: '10px', background: 'transparent', color: '#fff', border: '1px solid #666', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}
        >
          Cancel
        </button>
      </div>
    </div>,
    document.body
  );
}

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
  const details = calcLoanPaymentDetails(loanDebt, rules, economyRules);
  const [amountInput, setAmountInput] = useState<string>(String(details.minRequiredPayment));

  const parsedAmount = Math.floor(parseInt(amountInput, 10) || 0);
  const breakdown = calcLoanPaymentBreakdown(loanDebt, parsedAmount, details, economyRules);
  const maxPayable = Math.min(playerMoney, details.fullPayoffAmount);

  const canConfirm = parsedAmount >= details.minRequiredPayment && breakdown.payment > 0 && playerMoney >= breakdown.payment;

  let validationError = '';
  if (parsedAmount <= 0) {
    validationError = 'Enter a valid loan payment amount.';
  } else if (parsedAmount < details.minRequiredPayment) {
    validationError = `Minimum payment required to count is $${details.minRequiredPayment}.`;
  } else if (breakdown.payment > playerMoney) {
    validationError = `Not enough cash (Costs $${breakdown.payment}, you have $${playerMoney}).`;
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
      <h3 style={{ margin: '0 0 8px 0', color: '#38bdf8' }}>💵 Custom Loan Repayment</h3>
      <div style={{ fontSize: '13px', color: '#ccc', marginBottom: '12px' }}>
        Debt Remaining: <strong>${loanDebt}</strong> | Available Cash: <strong>${playerMoney}</strong>
      </div>

      <div style={{ fontSize: '12px', color: '#bae6fd', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '8px 10px', borderRadius: '6px', marginBottom: '14px' }}>
        Minimum Required to Satisfy Billing Cycle: <strong>${details.minRequiredPayment}</strong>
        {alreadyPaidThisTurn && <span style={{ color: '#4ade80', marginInlineStart: '6px' }}>(✓ Already met)</span>}
      </div>

      <div style={{ background: 'rgba(0,0,0,0.4)', padding: '14px', borderRadius: '8px', marginBottom: '14px', textAlign: 'start' }}>
        <label htmlFor="loan-payment-input" style={{ display: 'block', fontSize: '12px', color: '#aaa', marginBottom: '6px' }}>
          Payment Amount ($) [Min ${details.minRequiredPayment} – Full ${details.fullPayoffAmount}]:
        </label>
        <input
          id="loan-payment-input"
          type="number"
          min={details.minRequiredPayment}
          max={details.fullPayoffAmount}
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          style={{ width: '100%', padding: '8px', background: '#222', color: '#fff', border: '1px solid #555', borderRadius: '4px', boxSizing: 'border-box', marginBottom: '10px' }}
          placeholder="Enter payment..."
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
                {isFull ? `Pay Full ($${preset})` : isMin ? `Min ($${preset})` : `$${preset}`}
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
              Max Cash (${maxPayable})
            </button>
          )}
        </div>
      </div>

      <div style={{ textAlign: 'start', background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '6px', marginBottom: '14px', fontSize: '12px', lineHeight: '1.6' }}>
        <div><strong>Cash Paid:</strong> ${breakdown.payment}</div>
        <div><strong>Applied to Principal:</strong> -${breakdown.principalApplied}</div>
        <div><strong>Bank Fee ({Math.round(details.interestRate * 100)}%):</strong> ${breakdown.interestFee}</div>
        <div><strong>Remaining Debt:</strong> ${breakdown.remainingDebt}</div>
        <div>
          <strong>Counts Toward Cycle Minimum:</strong>{' '}
          <span style={{ color: breakdown.meetsMinimum ? '#4ade80' : '#f87171', fontWeight: 'bold' }}>
            {breakdown.meetsMinimum ? '✓ Yes' : `✗ No (Need $${details.minRequiredPayment}+)`}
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
          Confirm Payment (${breakdown.payment})
        </button>
        <button
          type="button"
          onClick={onClose}
          style={{ flex: 1, padding: '10px', background: 'transparent', color: '#fff', border: '1px solid #666', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}
        >
          Cancel
        </button>
      </div>
    </div>,
    document.body
  );
}

export function StockTradeRow({ stock, price, owned, playerMoney, onAction }: { stock: StockDef, price: number, owned: number, playerMoney: number, onAction: (payload: any) => void }) {
  const { t } = useTranslation();
  const [tradeMode, setTradeMode] = useState<'buy' | 'sell' | null>(null);
  const [reasonMsg, setReasonMsg] = useState<string | null>(null);

  const canBuy = price > 0 && playerMoney >= price;
  const canSell = owned > 0;

  const handleBuyClick = () => {
    if (!canBuy) {
      setReasonMsg(`You need at least $${price} in cash to buy 1 share of ${stock.name}. You currently have $${playerMoney}.`);
    } else {
      setTradeMode('buy');
    }
  };

  const handleSellClick = () => {
    if (!canSell) {
      setReasonMsg(`You do not own any shares of ${stock.name} to sell.`);
    } else {
      setTradeMode('sell');
    }
  };

  return (
    <div style={{ padding: '12px', border: '1px solid #4aa', borderRadius: '6px', background: 'rgba(255,255,255,0.02)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
        <strong>{t(`stock.${stock.id}`, { defaultValue: stock.name })}</strong>
        <span style={{ color: '#00e5ff', fontWeight: 'bold' }}>
          {t('stocks.price', { price, defaultValue: `$${price}/share` })}
        </span>
      </div>
      <div style={{ fontSize: '12px', marginBottom: '12px', color: '#ccc' }}>
        {t('stocks.owned', { count: owned, defaultValue: `Owned: ${owned} shares` })}
      </div>

      <div style={{ display: 'flex', gap: '10px' }}>
        <button 
          onClick={handleBuyClick}
          style={{ 
            flex: 1, 
            padding: '8px',
            background: canBuy ? '#2ecc71' : '#555', 
            color: canBuy ? '#000' : '#aaa', 
            border: 'none', 
            borderRadius: '4px', 
            fontWeight: 'bold', 
            cursor: 'pointer',
            opacity: canBuy ? 1 : 0.6
          }}
        >
          {t('stocks.buyBtn', { defaultValue: 'Buy' })}
        </button>
        <button 
          onClick={handleSellClick}
          style={{ 
            flex: 1, 
            padding: '8px',
            background: canSell ? '#e74c3c' : '#555', 
            color: canSell ? '#fff' : '#aaa', 
            border: 'none', 
            borderRadius: '4px', 
            fontWeight: 'bold', 
            cursor: 'pointer',
            opacity: canSell ? 1 : 0.6
          }}
        >
          {t('stocks.sellBtn', { defaultValue: 'Sell' })}
        </button>
      </div>

      {reasonMsg && (
        <ActionReasonModal 
          title="Stock Trade Unavailable" 
          reason={reasonMsg} 
          onClose={() => setReasonMsg(null)} 
        />
      )}

      {tradeMode && (
        <StockTradeDialog
          stock={stock}
          price={price}
          owned={owned}
          playerMoney={playerMoney}
          mode={tradeMode}
          onConfirm={(quantity, amount) => {
            if (tradeMode === 'buy') {
              onAction({ type: 'buy_stock', stockId: stock.id, quantity, cost: amount });
            } else {
              onAction({ type: 'sell_stock', stockId: stock.id, quantity, revenue: amount });
            }
            setTradeMode(null);
          }}
          onClose={() => setTradeMode(null)}
        />
      )}
    </div>
  );
}

export interface BankInterfaceProps extends InteractionProps {
  campaign?: CampaignBundle;
  turn?: number;
  economicIndex?: number;
  rules?: GameRules;
  economySimulation?: EconomySimulationState;
  activeTab?: 'banking' | 'stocks' | 'loans';
  onTabChange?: (tab: 'banking' | 'stocks' | 'loans') => void;
  compact?: boolean;
}

export function BankInterface({
  player,
  onAction,
  campaign,
  turn = 1,
  economicIndex = 0,
  rules,
  economySimulation,
  activeTab,
  onTabChange,
  compact = false
}: BankInterfaceProps) {
  const { t } = useTranslation();
  const [internalTab, setInternalTab] = useState<'banking'|'stocks'|'loans'>('banking');
  const tab = activeTab ?? internalTab;
  const setTab = onTabChange ?? setInternalTab;
  const [bankDialogMode, setBankDialogMode] = useState<'deposit' | 'withdraw' | null>(null);
  const [reasonMsg, setReasonMsg] = useState<string | null>(null);

  const loanPaymentAmount = campaign?.config?.economyRules?.loanPaymentAmount ?? 50;
  const loanDetails = calcLoanPaymentDetails(player.loanDebt || 0, rules, campaign?.config?.economyRules);
  const [showLoanDialog, setShowLoanDialog] = useState(false);
  const assessment = calcLoanAssessment(player, campaign, turn, rules);

  const canDeposit = player.money > 0;
  const canWithdraw = player.bankSavings > 0;

  const handleDepositClick = () => {
    if (!canDeposit) {
      setReasonMsg("You don't have any cash to deposit.");
    } else {
      setBankDialogMode('deposit');
    }
  };

  const handleWithdrawClick = () => {
    if (!canWithdraw) {
      setReasonMsg("You don't have any bank savings to withdraw.");
    } else {
      setBankDialogMode('withdraw');
    }
  };
  
  return (
    <div className={`interaction-panel ${compact ? 'interaction-panel--compact' : ''}`}>
      {!onTabChange && (
        <div style={{ display: 'flex', gap: '10px', marginBottom: compact ? '8px' : '15px' }}>
          <button onClick={() => setTab('banking')} style={{ fontWeight: tab === 'banking' ? 'bold' : 'normal' }}>{t('bank.tabBanking', { defaultValue: 'Bank' })}</button>
          {(!campaign || !campaign.stocks || campaign.stocks.length > 0) && (
            <button 
              data-testid="tab-stocks"
              onClick={() => {
                if (tab !== 'stocks') {
                  onAction({ type: 'open_broker' });
                }
                setTab('stocks');
              }} 
              style={{ fontWeight: tab === 'stocks' ? 'bold' : 'normal' }}
            >
              {t('bank.tabStocks', { defaultValue: 'Stocks' })}
            </button>
          )}
          <button onClick={() => setTab('loans')} style={{ fontWeight: tab === 'loans' ? 'bold' : 'normal' }}>{t('bank.tabLoans', { defaultValue: 'Loans' })}</button>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: compact ? '10px' : '20px' }}>
        <div>
          <strong>{t('bank.cash', { defaultValue: 'Cash:' })}</strong> ${player.money}
        </div>
        {tab === 'banking' && (
          <div>
            <strong>{t('bank.savings', { defaultValue: 'Savings:' })}</strong> 🏦${player.bankSavings}
          </div>
        )}
        {tab === 'loans' && (
          <div style={{ display: 'flex', gap: '15px' }}>
            <div>
              <strong>{t('bank.debt', { defaultValue: 'Debt:' })}</strong> ${player.loanDebt || 0}
            </div>
            {player.loanDebt > 0 && player.loanPaymentDeadline > 0 && (
              <div>
                <strong>Due:</strong> Week {player.loanPaymentDeadline}
                {player.loanPaymentDeadline < turn && (
                  <span style={{ color: '#ef4444', fontWeight: 'bold', marginInlineStart: '6px' }}>(OVERDUE)</span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      
      {tab === 'banking' && (
        <div 
          className="bank-actions-grid"
          style={{ 
            display: 'grid', 
            gridTemplateColumns: '1fr 1fr', 
            gap: compact ? '6px' : '14px', 
            marginTop: compact ? '4px' : '12px' 
          }}
        >
          <button 
            data-testid="btn-bank-deposit"
            onClick={handleDepositClick}
            className="bank-action-btn"
            style={{
              padding: compact ? '5px 10px' : '12px 18px',
              background: canDeposit ? '#2ecc71' : '#555',
              color: canDeposit ? '#000' : '#aaa',
              border: 'none',
              borderRadius: compact ? '6px' : '8px',
              fontWeight: 'bold',
              fontSize: compact ? '12px' : '14px',
              cursor: canDeposit ? 'pointer' : 'not-allowed',
              opacity: canDeposit ? 1 : 0.6,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? '6px' : '10px'
            }}
          >
            <span style={{ fontSize: compact ? '0.95rem' : '1.35rem' }}>📥</span>
            <span>{t('bank.depositBtn', { defaultValue: 'Deposit' })}</span>
          </button>
          <button 
            data-testid="btn-bank-withdraw"
            onClick={handleWithdrawClick}
            className="bank-action-btn"
            style={{
              padding: compact ? '5px 10px' : '12px 18px',
              background: canWithdraw ? '#3498db' : '#555',
              color: canWithdraw ? '#fff' : '#aaa',
              border: 'none',
              borderRadius: compact ? '6px' : '8px',
              fontWeight: 'bold',
              fontSize: compact ? '12px' : '14px',
              cursor: canWithdraw ? 'pointer' : 'not-allowed',
              opacity: canWithdraw ? 1 : 0.6,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? '6px' : '10px'
            }}
          >
            <span style={{ fontSize: compact ? '0.95rem' : '1.35rem' }}>📤</span>
            <span>{t('bank.withdrawBtn', { defaultValue: 'Withdraw' })}</span>
          </button>
        </div>
      )}

      {reasonMsg && (
        <ActionReasonModal 
          title="Bank Action Unavailable" 
          reason={reasonMsg} 
          onClose={() => setReasonMsg(null)} 
        />
      )}

      {bankDialogMode && (
        <BankTransactionDialog
          mode={bankDialogMode}
          playerCash={player.money}
          playerSavings={player.bankSavings}
          onConfirm={(amount) => {
            const finalAmount = bankDialogMode === 'deposit' ? amount : -amount;
            onAction({ type: 'bank_transaction', amount: finalAmount });
            setBankDialogMode(null);
          }}
          onClose={() => setBankDialogMode(null)}
        />
      )}

      {tab === 'stocks' && (
        <div style={{ display: 'grid', gridTemplateColumns: compact ? 'repeat(auto-fit, minmax(180px, 1fr))' : 'repeat(auto-fit, minmax(220px, 1fr))', gap: compact ? '6px' : '10px' }}>
          {(campaign?.stocks || [
            { id: 'tbills', name: 'Treasury Bills', type: 'fixed', basePrice: 100 },
            { id: 'blue_chip', name: 'Blue Chip Stocks', type: 'fluctuating', basePrice: 49 },
            { id: 'penny_stocks', name: 'Penny Stocks', type: 'fluctuating', basePrice: 7 }
          ]).map(stock => {
            let price = stock.basePrice;
            if (stock.type === 'fluctuating') {
              const seed = turn * 997 + stock.id.charCodeAt(0) * 31;
              price = calcStockPrice(stock.basePrice, economicIndex, seed, economySimulation, stock.id, campaign?.config?.economyRules);
            }
            const owned = stock.id === 'tbills' 
              ? (player.inventory?.stocks?.tBills || 0)
              : (player.inventory?.stocks?.holdings?.[stock.id] || 0);

            return <StockTradeRow key={stock.id} stock={stock as any} price={price} owned={owned} playerMoney={player.money} onAction={onAction} />;
          })}
        </div>
      )}

      {tab === 'loans' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '8px' : '14px', marginTop: compact ? '6px' : '10px' }}>
          {rules?.helpfulUI && (
            <div 
              data-testid="helpful-loan-assessment"
              style={{
                background: assessment.eligible ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                border: `1px solid ${assessment.eligible ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`,
                borderRadius: '8px',
                padding: compact ? '8px 12px' : '14px 16px',
                fontSize: compact ? '12px' : '13px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: compact ? '4px' : '8px' }}>
                <span style={{ fontWeight: 'bold', fontSize: compact ? '13px' : '14px', color: assessment.eligible ? '#4ade80' : '#f87171' }}>
                  📊 Approval Chance: {assessment.approvalChance}% ({assessment.eligible ? 'Approved' : 'Refused'})
                </span>
                <span style={{ fontWeight: 'bold', fontSize: compact ? '13px' : '15px', color: assessment.eligible ? '#38bdf8' : '#9ca3af' }}>
                  Likely Loan: ${assessment.estimatedAmount}
                </span>
              </div>
              <div style={{ color: '#e5e7eb', marginBottom: compact ? '4px' : '8px' }}>
                {assessment.reasonText}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: compact ? '8px' : '14px', fontSize: compact ? '11px' : '12px', color: '#9ca3af', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: compact ? '4px' : '8px' }}>
                <span>💼 Wage: {player.currentJobId ? `$${player.currentWage}/hr` : 'Unemployed'}</span>
                <span>💧 Liquidity Score: {assessment.liquidity.toFixed(2)}</span>
                <span>⚠️ Risk Factor: {assessment.risk.toFixed(2)}</span>
                {player.timesDefaulted > 0 && (
                  <span style={{ color: '#f87171' }}>🚨 Past Defaults: {player.timesDefaulted}</span>
                )}
                <span>
                  📅 {player.loanDebt > 0
                    ? `Min Due to Count: $${loanDetails.minRequiredPayment}/cycle${rules?.versionClass === 'advanced' ? ' (20% of debt, $50 min)' : ''}`
                    : `Terms: ${rules?.versionClass === 'advanced' ? 'Min 20% ($50 floor)' : `$${loanPaymentAmount}/mo`} on Week 4`}
                </span>
                {player.loanDebt > 0 && player.turnFlags?.loanPaidThisTurn && (
                  <span style={{ color: '#4ade80', fontWeight: 'bold' }}>✓ Cycle Payment Met</span>
                )}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: rules?.helpfulUI ? '1fr 1fr 1fr' : '1fr 1fr', gap: compact ? '8px' : '12px' }}>
            <button 
              onClick={() => onAction({ type: 'take_loan' })}
              style={{ 
                padding: compact ? '8px 10px' : '14px', 
                borderRadius: '8px',
                fontSize: compact ? '12px' : undefined,
                border: rules?.helpfulUI && !assessment.eligible ? '1px solid rgba(239, 68, 68, 0.5)' : undefined
              }}
            >
              📝 {rules?.helpfulUI 
                ? (assessment.eligible 
                    ? `Apply for Loan (+$${assessment.estimatedAmount}) (⏳ ${formatHours(campaign?.config?.timeRules?.loanCost ?? 2)})` 
                    : `Apply for Loan (Refused) (⏳ ${formatHours(campaign?.config?.timeRules?.loanCost ?? 2)})`)
                : t('bank.applyLoanBasic', { defaultValue: 'Apply for Loan' })
              }
            </button>
            <button 
              onClick={() => onAction({ type: 'pay_loan' })} 
              disabled={(player.loanDebt || 0) <= 0}
              style={{ 
                padding: compact ? '8px 10px' : '14px', 
                borderRadius: '8px',
                fontSize: compact ? '12px' : undefined,
                opacity: (player.loanDebt || 0) <= 0 ? 0.5 : 1,
                cursor: (player.loanDebt || 0) <= 0 ? 'not-allowed' : 'pointer'
              }}
            >
              {t('bank.makePayment', { amount: loanDetails.minRequiredPayment || loanPaymentAmount, defaultValue: `Make Loan Payment ($${loanDetails.minRequiredPayment || loanPaymentAmount} or remainder)` })}
            </button>
            {rules?.helpfulUI && (
              <button
                type="button"
                data-testid="btn-loan-custom-pay"
                disabled={(player.loanDebt || 0) <= 0}
                onClick={() => setShowLoanDialog(true)}
                style={{
                  padding: compact ? '8px 10px' : '14px',
                  borderRadius: '8px',
                  fontSize: compact ? '12px' : undefined,
                  opacity: (player.loanDebt || 0) <= 0 ? 0.5 : 1,
                  cursor: (player.loanDebt || 0) <= 0 ? 'not-allowed' : 'pointer',
                  border: (player.loanDebt || 0) > 0 ? '1px solid rgba(56, 189, 248, 0.5)' : undefined
                }}
              >
                💵 {t('bank.customRepay', { defaultValue: 'Custom / Pay Full...' })}
              </button>
            )}
          </div>

          {showLoanDialog && player.loanDebt > 0 && (
            <LoanPaymentDialog
              loanDebt={player.loanDebt}
              playerMoney={player.money}
              rules={rules}
              economyRules={campaign?.config?.economyRules}
              alreadyPaidThisTurn={Boolean(player.turnFlags?.loanPaidThisTurn)}
              onConfirm={(amount) => {
                onAction({ type: 'pay_loan', amount });
                setShowLoanDialog(false);
              }}
              onClose={() => setShowLoanDialog(false)}
            />
          )}
        </div>
      )}
    </div>
  );
}
