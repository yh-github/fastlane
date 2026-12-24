import { useTranslation } from 'react-i18next';
import type { GameRules, PlayerState } from '../../../../engine/gameState';
import type { FastFoodEatMode, GameAction } from '../../../../engine/actions/types';
import { calcEconomyPrice } from '../../../../engine/economyEngine';
import { scopedTranslate } from '../../../scopedTranslate';

interface ShopPurchaseSectionProps {
  itemId: string;
  player?: PlayerState;
  rules?: GameRules;
  economicIndex: number;
  adjustedPrice: number;
  isBulkGrocery: boolean;
  isLottery: boolean;
  buyQuantity: number;
  onBuyQuantityChange: (updater: (q: number) => number) => void;
  onBuyQuantitySet: (value: number) => void;
  isFastFoodCardOptionEnabled: boolean;
  eatMode: FastFoodEatMode;
  onEatModeChange: (mode: FastFoodEatMode) => void;
  canBuy: boolean;
  isBlockedByMoney: boolean;
  isBlockedBySpace: boolean;
  isBlockedByTime: boolean;
  onAction?: (action: GameAction) => void;
  onClose: () => void;
}

export function ShopPurchaseSection({
  itemId,
  player,
  rules,
  economicIndex,
  adjustedPrice,
  isBulkGrocery,
  isLottery,
  buyQuantity,
  onBuyQuantityChange,
  onBuyQuantitySet,
  isFastFoodCardOptionEnabled,
  eatMode,
  onEatModeChange,
  canBuy,
  isBlockedByMoney,
  isBlockedBySpace,
  isBlockedByTime,
  onAction,
  onClose,
}: ShopPurchaseSectionProps) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'shop');
  const plural = buyQuantity > 1 ? 's' : '';
  const weeklyPrice = Math.round(adjustedPrice / buyQuantity);
  const bulkSavings = calcEconomyPrice(55, economicIndex ?? 0) * buyQuantity - adjustedPrice;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {(isBulkGrocery || (isLottery && rules?.advancedStores)) && (
        <div style={{
          background: 'rgba(0, 0, 0, 0.45)',
          border: '1px solid rgba(0, 229, 255, 0.25)',
          borderRadius: '8px',
          padding: '8px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 'bold', color: '#00e5ff' }}>
              {isBulkGrocery ? say('groceryWeeks', '🥗 Weeks of Groceries:') : say('ticketPacks', '🎟️ Ticket Packs (10/pack):')}
            </span>
            <span style={{ fontSize: '0.80rem', fontWeight: 'bold', color: '#fff' }}>
              {isBulkGrocery
                ? say('weeks', `${buyQuantity} wk${plural}`, { weeks: buyQuantity })
                : say('tickets', `${buyQuantity * 10} tickets (${buyQuantity} pack${plural})`, { tickets: buyQuantity * 10, packs: buyQuantity })}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              data-testid="btn-qty-minus"
              onClick={() => onBuyQuantityChange(q => Math.max(1, q - 1))}
              disabled={buyQuantity <= 1}
              style={{
                padding: '2px 10px',
                background: buyQuantity <= 1 ? '#334155' : 'rgba(0, 229, 255, 0.2)',
                border: '1px solid rgba(0, 229, 255, 0.4)',
                borderRadius: '4px',
                color: '#fff',
                fontWeight: 'bold',
                cursor: buyQuantity <= 1 ? 'not-allowed' : 'pointer',
                fontSize: '0.85rem'
              }}
            >
              -
            </button>

            <input
              type="range"
              data-testid="input-qty-slider"
              min={1}
              max={isBulkGrocery ? 12 : 10}
              value={buyQuantity}
              onChange={(e) => onBuyQuantitySet(Number(e.target.value))}
              style={{ flex: 1, cursor: 'pointer' }}
            />

            <button
              type="button"
              data-testid="btn-qty-plus"
              onClick={() => onBuyQuantityChange(q => Math.min(isBulkGrocery ? 12 : 10, q + 1))}
              disabled={buyQuantity >= (isBulkGrocery ? 12 : 10)}
              style={{
                padding: '2px 10px',
                background: buyQuantity >= (isBulkGrocery ? 12 : 10) ? '#334155' : 'rgba(0, 229, 255, 0.2)',
                border: '1px solid rgba(0, 229, 255, 0.4)',
                borderRadius: '4px',
                color: '#fff',
                fontWeight: 'bold',
                cursor: buyQuantity >= (isBulkGrocery ? 12 : 10) ? 'not-allowed' : 'pointer',
                fontSize: '0.85rem'
              }}
            >
              +
            </button>
          </div>

          <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
            {(isBulkGrocery ? [1, 2, 4, 6, 12] : [1, 2, 5, 10]).map(preset => (
              <button
                key={preset}
                type="button"
                data-testid={`btn-qty-preset-${preset}`}
                onClick={() => onBuyQuantitySet(preset)}
                style={{
                  fontSize: '0.68rem',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: buyQuantity === preset ? 'var(--accent-cyan, #00e5ff)' : 'rgba(255, 255, 255, 0.08)',
                  color: buyQuantity === preset ? '#000' : '#cbd5e1',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: buyQuantity === preset ? 'bold' : 'normal'
                }}
              >
                {isBulkGrocery ? say('weeksShort', `${preset}w`, { weeks: preset }) : `${preset * 10}`}
              </button>
            ))}
          </div>

          {isBulkGrocery && (
            <div style={{ fontSize: '0.68rem', color: '#94a3b8', textAlign: 'center' }}>
              {say('perWeek', `$${weeklyPrice}/wk`, { cost: weeklyPrice })} • {bulkSavings > 0
                ? say('savings', `Bulk savings: $${bulkSavings}`, { amount: bulkSavings })
                : say('standardRate', 'Standard rate')}
            </div>
          )}
        </div>
      )}

      {isFastFoodCardOptionEnabled && (
        <fieldset
          data-testid="fast-food-eat-mode-fieldset"
          style={{
            background: 'rgba(0, 0, 0, 0.45)',
            border: '1px solid rgba(0, 229, 255, 0.25)',
            borderRadius: '8px',
            padding: '8px 10px',
            margin: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '6px'
          }}
        >
          <legend style={{ fontSize: '0.74rem', fontWeight: 'bold', color: '#00e5ff', padding: '0 4px' }}>
            🍽️ {t('storeFront.diningOption', { defaultValue: 'Dining Option' })}
          </legend>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            <label
              htmlFor={`fastfood-quick-${itemId}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                minHeight: '44px',
                padding: '6px 8px',
                borderRadius: '6px',
                background: eatMode === 'quick' ? 'rgba(0, 229, 255, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                border: eatMode === 'quick' ? '1.5px solid #00e5ff' : '1px solid rgba(255, 255, 255, 0.12)',
                cursor: 'pointer',
                boxSizing: 'border-box'
              }}
            >
              <input
                id={`fastfood-quick-${itemId}`}
                data-testid="radio-fastfood-quick"
                type="radio"
                name={`fastfood-mode-${itemId}`}
                value="quick"
                checked={eatMode === 'quick'}
                onChange={() => onEatModeChange('quick')}
                style={{ accentColor: '#00e5ff', margin: 0, flexShrink: 0 }}
              />
              <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
                <strong style={{ fontSize: '0.74rem', color: '#fff' }}>{say('grabAndGo', '🏃 Grab & Go (0h)')}</strong>
                <span style={{ fontSize: '0.64rem', color: '#cbd5e1' }}>{say('foodOnly', 'Food only • No bonuses')}</span>
              </span>
            </label>
            <label
              htmlFor={`fastfood-dine-${itemId}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                minHeight: '44px',
                padding: '6px 8px',
                borderRadius: '6px',
                background: eatMode === 'dine_in' ? 'rgba(0, 229, 255, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                border: eatMode === 'dine_in' ? '1.5px solid #00e5ff' : '1px solid rgba(255, 255, 255, 0.12)',
                cursor: 'pointer',
                boxSizing: 'border-box'
              }}
            >
              <input
                id={`fastfood-dine-${itemId}`}
                data-testid="radio-fastfood-dine_in"
                type="radio"
                name={`fastfood-mode-${itemId}`}
                value="dine_in"
                checked={eatMode === 'dine_in'}
                onChange={() => onEatModeChange('dine_in')}
                style={{ accentColor: '#00e5ff', margin: 0, flexShrink: 0 }}
              />
              <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
                <strong style={{ fontSize: '0.74rem', color: '#fff' }}>{say('sitDown', '🍽️ Sit-Down (1h)')}</strong>
                <span style={{ fontSize: '0.64rem', color: (player?.hoursRemaining ?? 0) < 1 ? '#f87171' : '#cbd5e1' }}>
                  {(player?.hoursRemaining ?? 0) < 1 ? say('needHour', 'Need 1h remaining') : say('allBonuses', 'Full Phys/Mental/Social')}
                </span>
              </span>
            </label>
          </div>
        </fieldset>
      )}

      <button
        type="button"
        data-action-target={`buy-${itemId}`}
        data-testid={`btn-buy-modal-${itemId}`}
        disabled={!canBuy || !onAction}
        onClick={() => {
          onAction?.({
            type: 'buy',
            itemId,
            quantity: (isBulkGrocery || (isLottery && rules?.advancedStores)) ? buyQuantity : undefined,
            ...(isFastFoodCardOptionEnabled ? { eatMode } : {})
          });
          onClose();
        }}
        style={{
          width: '100%',
          padding: '10px 14px',
          backgroundColor: canBuy ? 'var(--accent-cyan, #00e5ff)' : '#334155',
          color: canBuy ? '#000000' : '#94a3b8',
          border: canBuy ? 'none' : '1px solid rgba(255, 255, 255, 0.15)',
          borderRadius: '8px',
          fontWeight: 'bold',
          fontSize: '0.88rem',
          cursor: canBuy ? 'pointer' : 'not-allowed',
          boxShadow: canBuy ? '0 0 14px rgba(0, 229, 255, 0.4)' : 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px'
        }}
      >
        <span>🛒 {t('storeFront.buy', { defaultValue: 'BUY' })} (${adjustedPrice})</span>
        {!canBuy && isBlockedByMoney && <span style={{ fontSize: '0.74rem', color: '#f87171' }}>({t('action.error.notEnoughMoney', { defaultValue: 'Too expensive' })})</span>}
        {!canBuy && !isBlockedByMoney && isBlockedBySpace && <span style={{ fontSize: '0.74rem', color: '#f87171' }}>({t('storeFront.noSpace', { defaultValue: 'No space' })})</span>}
        {!canBuy && !isBlockedByMoney && !isBlockedBySpace && isBlockedByTime && <span style={{ fontSize: '0.74rem', color: '#f87171' }}>({t('storeFront.notEnoughTime', { defaultValue: 'Not enough time' })})</span>}
      </button>
    </div>
  );
}
