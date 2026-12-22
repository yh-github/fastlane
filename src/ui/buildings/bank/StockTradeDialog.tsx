import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { StockDef } from '../../../engine/dataLoader';
import type { StockQuote } from '../../../engine/quotes';

export function StockTradeDialog({ 
  stock, 
  quote, 
  owned, 
  playerMoney, 
  mode, 
  onConfirm, 
  onClose 
}: { 
  stock: StockDef;
  quote: StockQuote;
  owned: number;
  playerMoney: number;
  mode: 'buy' | 'sell';
  onConfirm: (quantity: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [sharesInput, setSharesInput] = useState<string>('1');
  const { price, sellFeePerShare, netSellPrice } = quote;
  const [cashInput, setCashInput] = useState<string>(String(price));

  const sellFeePercent = stock.sellFeePercent || 0;

  const numShares = Math.max(0, parseInt(sharesInput, 10) || 0);

  const handleSharesChange = (valStr: string) => {
    setSharesInput(valStr);
    const parsed = parseInt(valStr, 10);
    if (!isNaN(parsed) && parsed >= 0) {
      const calculatedCash = mode === 'buy' ? parsed * price : parsed * netSellPrice;
      setCashInput(String(calculatedCash));
    } else {
      setCashInput('');
    }
  };

  const handleCashChange = (valStr: string) => {
    setCashInput(valStr);
    const parsedCash = parseFloat(valStr);
    if (!isNaN(parsedCash) && parsedCash >= 0) {
      const targetPrice = mode === 'buy' ? price : netSellPrice;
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
  const netRevenue = numShares * netSellPrice;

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
          onClick={() => onConfirm(numShares)}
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
