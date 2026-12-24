import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ControllerAction } from '../../../engine/gameController';
import type { StockDef } from '../../../engine/dataLoader';
import type { StockQuote } from '../../../engine/quotes';
import { ActionReasonModal } from '../ActionReasonModal';
import { StockTradeDialog } from './StockTradeDialog';

export function StockTradeRow({ stock, quote, owned, playerMoney, onAction }: { stock: StockDef, quote: StockQuote, owned: number, playerMoney: number, onAction: (action: ControllerAction) => void }) {
  const { t } = useTranslation();
  const { price } = quote;
  const [tradeMode, setTradeMode] = useState<'buy' | 'sell' | null>(null);
  const [reasonMsg, setReasonMsg] = useState<string | null>(null);

  const canBuy = price > 0 && playerMoney >= price;
  const canSell = owned > 0;
  const stockName = t(`stock.${stock.id}`, { defaultValue: stock.name });

  const handleBuyClick = () => {
    if (!canBuy) {
      setReasonMsg(t('stocks.cannotBuy', {
        price,
        stock: stockName,
        cash: playerMoney,
        defaultValue: `You need at least $${price} in cash to buy 1 share of ${stockName}. You currently have $${playerMoney}.`
      }));
    } else {
      setTradeMode('buy');
    }
  };

  const handleSellClick = () => {
    if (!canSell) {
      setReasonMsg(t('stocks.cannotSell', { stock: stockName, defaultValue: `You do not own any shares of ${stockName} to sell.` }));
    } else {
      setTradeMode('sell');
    }
  };

  return (
    <div style={{ padding: '12px', border: '1px solid #4aa', borderRadius: '6px', background: 'rgba(255,255,255,0.02)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
        <strong>{stockName}</strong>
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
          title={t('stocks.unavailable', { defaultValue: 'Stock Trade Unavailable' })}
          reason={reasonMsg} 
          onClose={() => setReasonMsg(null)} 
        />
      )}

      {tradeMode && (
        <StockTradeDialog
          stock={stock}
          quote={quote}
          owned={owned}
          playerMoney={playerMoney}
          mode={tradeMode}
          onConfirm={(quantity) => {
            if (tradeMode === 'buy') {
              onAction({ type: 'buy_stock', stockId: stock.id, quantity });
            } else {
              onAction({ type: 'sell_stock', stockId: stock.id, quantity });
            }
            setTradeMode(null);
          }}
          onClose={() => setTradeMode(null)}
        />
      )}
    </div>
  );
}
