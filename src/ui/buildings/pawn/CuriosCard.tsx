import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ensurePlayerCurios, getCurioDef } from '../../../engine/curioCatalog';
import { calcCurioScaledLifestyle } from '../../../engine/gameState';
import { quoteKnickKnack } from '../../../engine/quotes';
import { translateEngineText } from '../../../locales/engineText';
import { scopedTranslate } from '../../scopedTranslate';
import type { PawnSectionProps } from './pawnShopView';

/** Sell curios for good, in bulk or picked one by one. */
export function CuriosCard({ player, onAction, campaign, priceContext, compact }: PawnSectionProps) {
  const { t } = useTranslation();
  const [showCuriosPicker, setShowCuriosPicker] = useState(false);
  const knickKnacksOnDisplay = player.inventory.knickKnacks || 0;
  const uninspectedCount = player.inventory.uninspectedKnickKnacks || 0;
  const knickKnacksCount = knickKnacksOnDisplay + uninspectedCount;
  const knickKnackVal = quoteKnickKnack(priceContext);
  const curios = ensurePlayerCurios(
    { ...player, inventory: { ...player.inventory, curios: [...(player.inventory.curios || [])] } },
    1
  );

  // Calculate lifestyle impacts
  const curLifestyle = calcCurioScaledLifestyle(knickKnacksOnDisplay, campaign);
  const afterSell1 = knickKnacksOnDisplay > 1 ? calcCurioScaledLifestyle(knickKnacksOnDisplay - 1, campaign) : 0;
  const diff1 = afterSell1 - curLifestyle;
  const afterSell5 = knickKnacksOnDisplay > 5 ? calcCurioScaledLifestyle(knickKnacksOnDisplay - 5, campaign) : 0;
  const diff5 = afterSell5 - curLifestyle;

  if (knickKnacksCount === 0) return null;

  const say = scopedTranslate(t, 'curiosCard');
  const space = knickKnacksCount * 2;
  const describeStock = () => {
    const stock = { count: knickKnacksCount, shown: knickKnacksOnDisplay, hidden: uninspectedCount, space, price: knickKnackVal };
    if (uninspectedCount > 0 && knickKnacksOnDisplay > 0) {
      return say('stockMixed', `You own ${stock.count} curios (${stock.shown} on display, ${stock.hidden} uninspected) · ${space} space. Sell value: $${stock.price} each.`, stock);
    }
    return uninspectedCount > 0
      ? say('stockHidden', `You have ${stock.hidden} uninspected curio(s) (${space} space). Sell value: $${stock.price} each.`, stock)
      : say('stockShown', `You have ${stock.shown} on display (${space} space). Sell value: $${stock.price} each.`, stock);
  };
  /** What selling some of the curios brings and costs. */
  const describeSale = (label: string, amount: number, lifestyleChange: number) => (
    <span>
      • <strong style={{ color: '#fef08a' }}>{label}</strong>{' '}
      {say('saleGain', `+$${knickKnackVal * amount} | -${amount * 2} Space |`, { price: knickKnackVal * amount, space: amount * 2 })}{' '}
      {lifestyleChange === 0
        ? <span style={{ color: '#94a3b8' }}>{say('lifestyleSame', 'Lifestyle unchanged')}</span>
        : <span style={{ color: '#f87171' }}>{say('lifestyleChange', `${lifestyleChange} Lifestyle`, { change: lifestyleChange })}</span>}
    </span>
  );

  return (
    <div
      data-testid="pawn-knick-knacks-card"
      style={{
        background: 'linear-gradient(145deg, rgba(41, 37, 36, 0.4) 0%, rgba(28, 25, 23, 0.6) 100%)',
        border: '1.5px solid rgba(234, 179, 8, 0.4)',
        borderRadius: '10px',
        padding: compact ? '8px 10px' : '12px',
        marginBottom: compact ? '8px' : '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? '6px' : '10px',
        boxShadow: '0 4px 14px rgba(0,0,0,0.5)'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: compact ? '18px' : '24px' }}>🏺</span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <strong style={{ fontSize: compact ? '12px' : '13px', color: '#facc15' }}>
                {t('pawnShop.curiosOnDisplay', { defaultValue: 'Curios & Knick-Knacks' })}
              </strong>
              <span style={{
                fontSize: compact ? '9px' : '10px',
                fontWeight: 'bold',
                padding: '1px 6px',
                borderRadius: '4px',
                background: 'rgba(234, 179, 8, 0.2)',
                color: '#facc15',
                border: '1px solid #facc15'
              }}>
                {say('badge', `+${curLifestyle} Lifestyle · ${space} Space`, { lifestyle: curLifestyle, space })}
              </span>
            </div>
            <div style={{ fontSize: compact ? '10px' : '11px', color: '#a8a29e', marginTop: '2px' }}>
              {describeStock()}
            </div>
          </div>
        </div>

        {/* Toggle Individual Curios Picker */}
        {curios.length > 0 && (
          <button
            data-testid="btn-toggle-curios-picker"
            onClick={() => setShowCuriosPicker(!showCuriosPicker)}
            style={{
              background: showCuriosPicker ? 'rgba(250, 204, 21, 0.25)' : 'rgba(255,255,255,0.06)',
              border: '1px solid #facc15',
              borderRadius: '6px',
              color: '#fef08a',
              fontSize: compact ? '10px' : '11px',
              fontWeight: 'bold',
              padding: compact ? '3px 8px' : '4px 10px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <span>{showCuriosPicker
              ? say('hide', '✕ Hide Curios')
              : say('pick', `🔍 Pick & Sell Individual (${curios.length})`, { amount: curios.length })}</span>
          </button>
        )}
      </div>

      {/* MODIFIER DIFF PREVIEW BANNER */}
      <div style={{
        background: 'rgba(0, 0, 0, 0.35)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '6px',
        padding: compact ? '4px 8px' : '6px 10px',
        fontSize: compact ? '10px' : '11px',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? '2px' : '3px'
      }}>
        <div style={{ color: '#38bdf8', fontWeight: 'bold' }}>
          📊 {t('pawnShop.modifierImpactTitle', { defaultValue: 'Selling Impact Breakdown' })}:
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: compact ? '8px' : '12px', color: '#d6d3d1' }}>
          {describeSale(say('sell1', 'Sell 1:'), 1, diff1)}
          {knickKnacksCount >= 5 && describeSale(say('sell5', 'Sell 5:'), 5, diff5)}
          <span>
            • <strong style={{ color: '#fef08a' }}>{say('sellAll', 'Sell All:')}</strong>{' '}
            {say('saleGain', `+$${knickKnackVal * knickKnacksCount} | -${space} Space |`, { price: knickKnackVal * knickKnacksCount, space })}{' '}
            <span style={{ color: '#f87171' }}>{say('lifestyleGone', `-${curLifestyle} Lifestyle (drops to 0)`, { lifestyle: curLifestyle })}</span>
          </span>
        </div>
      </div>

      {/* Bulk Sell Buttons */}
      <div style={{ display: 'flex', gap: compact ? '6px' : '8px', flexWrap: 'wrap' }}>
        <button
          data-action-target="pawn-knick-knack-1"
          onClick={() => onAction({ type: 'pawn_knick_knacks', count: 1 })}
          style={{
            flex: 1,
            minWidth: compact ? '75px' : '90px',
            padding: compact ? '5px 8px' : '7px 10px',
            minHeight: compact ? '32px' : '36px',
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid #eab308',
            borderRadius: '5px',
            color: '#fff',
            fontSize: compact ? '11px' : '12px',
            fontWeight: 'bold',
            cursor: 'pointer'
          }}
        >
          {t('pawnShop.sell1', { val: knickKnackVal, defaultValue: `Sell 1 (+$${knickKnackVal})` })}
        </button>
        {knickKnacksCount >= 5 && (
          <button
            data-action-target="pawn-knick-knack-5"
            onClick={() => onAction({ type: 'pawn_knick_knacks', count: 5 })}
            style={{
              flex: 1,
              minWidth: compact ? '75px' : '90px',
              padding: compact ? '5px 8px' : '7px 10px',
              minHeight: compact ? '32px' : '36px',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid #eab308',
              borderRadius: '5px',
              color: '#fff',
              fontSize: compact ? '11px' : '12px',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            {t('pawnShop.sell5', { val: knickKnackVal * 5, defaultValue: `Sell 5 (+$${knickKnackVal * 5})` })}
          </button>
        )}
        <button
          data-action-target="pawn-knick-knack-all"
          onClick={() => onAction({ type: 'pawn_knick_knacks', count: knickKnacksCount })}
          style={{
            flex: 1,
            minWidth: compact ? '75px' : '90px',
            padding: compact ? '5px 8px' : '7px 10px',
            minHeight: compact ? '32px' : '36px',
            background: 'linear-gradient(145deg, rgba(234,179,8,0.3), rgba(202,138,4,0.3))',
            border: '1px solid #facc15',
            borderRadius: '5px',
            color: '#fef08a',
            fontWeight: 'bold',
            fontSize: compact ? '11px' : '12px',
            cursor: 'pointer'
          }}
        >
          {t('pawnShop.sellAll', { count: knickKnacksCount, val: knickKnackVal * knickKnacksCount, defaultValue: `Sell All ${knickKnacksCount} (+$${knickKnackVal * knickKnacksCount})` })}
        </button>
      </div>

      {/* EXPANDABLE INDIVIDUAL CURIOS LIST */}
      {showCuriosPicker && (
        <div
          data-testid="pawn-individual-curios-list"
          style={{
            marginTop: '6px',
            padding: compact ? '6px' : '8px',
            background: 'rgba(0,0,0,0.4)',
            borderRadius: '8px',
            border: '1px dashed rgba(250, 204, 21, 0.3)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            maxHeight: compact ? '180px' : '220px',
            overflowY: 'auto'
          }}
        >
          <div style={{ fontSize: compact ? '10px' : '11px', color: '#fde047', fontWeight: 'bold' }}>
            {t('pawnShop.selectCurioPrompt', { defaultValue: 'Select a specific curio to sell:' })}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: compact ? 'repeat(auto-fill, minmax(170px, 1fr))' : 'repeat(auto-fill, minmax(220px, 1fr))', gap: '6px' }}>
            {curios.map((c) => {
              const def = getCurioDef(c.catalogId);
              const icon = c.icon || def.icon || '🏺';
              return (
                <div
                  key={c.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '6px',
                    padding: compact ? '3px 6px' : '5px 8px',
                    gap: '6px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                    <span style={{ fontSize: compact ? '1rem' : '1.2rem', flexShrink: 0 }}>{icon}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: compact ? '10px' : '11px', color: '#fff', fontWeight: 'bold', lineHeight: 1.25, overflowWrap: 'break-word' }}>
                        {translateEngineText(t, c.name)}
                      </div>
                      <div style={{ fontSize: compact ? '8px' : '9px', color: '#94a3b8' }}>
                        {say('week', `Week #${c.acquiredWeek || 1}`, { week: c.acquiredWeek || 1 })}
                      </div>
                    </div>
                  </div>
                  <button
                    data-testid={`btn-sell-curio-${c.id}`}
                    onClick={() => onAction({ type: 'pawn_knick_knacks', curioId: c.id })}
                    style={{
                      background: 'rgba(234, 179, 8, 0.2)',
                      border: '1px solid #facc15',
                      borderRadius: '4px',
                      color: '#fef08a',
                      fontSize: compact ? '9px' : '10px',
                      fontWeight: 'bold',
                      padding: compact ? '2px 6px' : '3px 8px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}
                  >
                    {say('sellThis', `Sell (+$${knickKnackVal})`, { price: knickKnackVal })}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
