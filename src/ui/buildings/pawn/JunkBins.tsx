import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ItemDef } from '../../../engine/dataLoader';
import { quotePawnDisplayItem } from '../../../engine/quotes';
import { isBrokenStock } from '../../../engine/shopStock';
import { getHomeSpace, getShelfItemName, getShelfItemSpace, type PawnSectionProps } from './pawnShopView';

/** `isTight` tightens the layout further, when the shop does not fit on the screen. */
type JunkBinProps = PawnSectionProps & { isTight: boolean };

/** What a dig through the junk bins turned up: take one item or leave the lot. */
function RummageResults({ batch, isTight, ...shop }: JunkBinProps & { batch: ItemDef[] }) {
  const { t } = useTranslation();
  const { player, onAction, rules, priceContext, compact } = shop;
  const homeSpace = getHomeSpace(shop, t);
  // Buttons wake up after a moment, so a double click on "Rummage" cannot buy anything
  const [isRummageArmed, setIsRummageArmed] = useState<boolean>(() => {
    return typeof process !== 'undefined' && process.env.NODE_ENV === 'test';
  });

  useEffect(() => {
    if (typeof process !== 'undefined' && process.env.NODE_ENV === 'test') {
      setIsRummageArmed(true);
      return;
    }
    setIsRummageArmed(false);
    const timer = setTimeout(() => setIsRummageArmed(true), 350);
    return () => clearTimeout(timer);
  }, [batch]);

  return (
    <div
      data-testid="pawn-rummage-results"
      style={{
        background: 'linear-gradient(165deg, rgba(30, 27, 22, 0.95) 0%, rgba(18, 16, 12, 0.98) 100%)',
        border: '2px solid #f59e0b',
        borderRadius: '10px',
        padding: isTight ? '6px 8px' : '14px',
        marginBottom: isTight ? '6px' : '16px',
        boxShadow: '0 4px 16px rgba(245, 158, 11, 0.2)'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isTight ? '2px' : '8px' }}>
        <h4 style={{ color: '#fbbf24', margin: 0, fontSize: isTight ? '0.88rem' : '1.02rem', fontWeight: 'bold' }}>
          🔍 {t('pawnShop.rummageItemTitle', { defaultValue: 'Unearthed Item' })}
        </h4>
      </div>
      <p style={{ margin: isTight ? '0 0 4px 0' : '0 0 12px 0', fontSize: isTight ? '0.70rem' : '0.82rem', color: '#d1d5db' }}>
        {isTight
          ? t('pawnShop.rummageCompactPickDesc', { defaultValue: 'Pick at most 1 item or leave the batch (Costs 1 hour).' })
          : t('pawnShop.rummageDesc', { defaultValue: 'Dig through unsorted bins of discarded goods and curios. You might find a bargain, a rare calming trinket, spare parts, or broken machinery. (Costs 1 hour)' })}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: compact ? '6px' : '10px', marginBottom: compact ? '6px' : '12px', maxWidth: '420px' }}>
        {batch.map((item, idx) => {
          const isTrinket = !!item.tags?.includes('rare_trinket');
          const isBroken = isBrokenStock(item);
          const isSpareParts = item.id === 'spare_parts';
          const price = quotePawnDisplayItem(item, priceContext);
          const canAfford = player.money >= price;
          const itemSpace = isTrinket ? 0 : getShelfItemSpace(item);
          const hasSpace = homeSpace.fits(itemSpace);
          const canBuy = canAfford && (!rules?.helpfulUI || hasSpace);

          const displayName = getShelfItemName(item, t);

          const handleBuyRummaged = async () => {
            if (!canBuy || !isRummageArmed) return;
            await onAction({
              type: 'buy_rummage_item',
              itemIndex: idx
            });
          };

          return (
            <div
              key={idx}
              className={`interaction-item store-item ${!canBuy ? 'interaction-item--disabled' : ''}`}
              style={{
                background: 'rgba(0, 0, 0, 0.45)',
                border: isTrinket ? '1px solid #10b981' : isBroken ? '1px solid #ef4444' : '1px solid #f59e0b',
                borderRadius: '8px',
                padding: compact ? '6px 8px' : '10px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: compact ? '8px' : '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: compact ? '8px' : '10px', flex: 1, minWidth: 0 }}>
                <img
                  src={`/assets/raw_images/${item.id}.png`}
                  alt={displayName}
                  style={{
                    width: compact ? '26px' : '36px',
                    height: compact ? '26px' : '36px',
                    objectFit: 'contain',
                    filter: isBroken ? 'grayscale(80%) sepia(30%)' : 'none'
                  }}
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span style={{
                    fontWeight: 'bold',
                    fontSize: compact ? '0.82rem' : '0.88rem',
                    color: isTrinket ? '#34d399' : isBroken ? '#fca5a5' : '#fef3c7',
                    lineHeight: 1.25,
                    overflowWrap: 'break-word'
                  }}>
                    {displayName}
                  </span>
                  <span style={{ fontSize: compact ? '0.70rem' : '0.74rem', color: '#9ca3af' }}>
                    {isTrinket ? t('pawnShop.kindTrinket', { defaultValue: 'Pocket Trinket (+1 Mental, 0 space)' })
                      : isSpareParts ? t('pawnShop.kindParts', { defaultValue: 'Repair Component (2 space)' })
                        : isBroken ? t('pawnShop.kindBroken', { defaultValue: 'Broken Appliance' })
                          : t(`itemCategory.${item.category}`, { defaultValue: item.category })}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontWeight: 'bold', fontSize: compact ? '0.85rem' : '0.92rem', color: '#34d399' }}>
                  ${price}
                </span>
                <button
                  data-testid={`buy-rummage-item-${idx}`}
                  onClick={handleBuyRummaged}
                  disabled={!canBuy || !isRummageArmed}
                  style={{
                    padding: compact ? '5px 10px' : '6px 12px',
                    borderRadius: '6px',
                    fontWeight: 'bold',
                    fontSize: compact ? '0.78rem' : '0.82rem',
                    minHeight: compact ? '32px' : undefined,
                    background: (canBuy && isRummageArmed) ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : '#374151',
                    color: (canBuy && isRummageArmed) ? '#fff' : '#6b7280',
                    border: 'none',
                    cursor: (canBuy && isRummageArmed) ? 'pointer' : 'not-allowed',
                    boxShadow: (canBuy && isRummageArmed) ? '0 0 8px rgba(16, 185, 129, 0.4)' : 'none',
                    opacity: isRummageArmed ? 1 : 0.65,
                    pointerEvents: isRummageArmed ? 'auto' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {isRummageArmed
                    ? t('pawnShop.btnTakeBargain', { defaultValue: 'Take Item' })
                    : t('appraisalDilemma.armingPrompt', { defaultValue: 'Reviewing...' })}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
        {player.hoursRemaining >= 1 && (
          <button
            data-testid="rummage-again-btn"
            onClick={() => onAction({ type: 'rummage_pawn_shop' })}
            style={{
              padding: compact ? '4px 10px' : '6px 12px',
              background: 'rgba(59, 130, 246, 0.2)',
              color: '#60a5fa',
              border: '1px solid rgba(59, 130, 246, 0.4)',
              borderRadius: '6px',
              fontSize: compact ? '0.78rem' : '0.82rem',
              minHeight: compact ? '30px' : undefined,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            🔄 {rules?.helpfulUI ? t('pawnShop.btnRummageAgain', { defaultValue: 'Draw Another (1 hr)' }) : t('pawnShop.btnRummageAgainBasic', { defaultValue: 'Draw Another' })}
          </button>
        )}
        <button
          data-testid="pass-pawn-rummage-btn"
          onClick={() => onAction({ type: 'close_rummage' })}
          style={{
            padding: compact ? '4px 10px' : '6px 12px',
            background: 'rgba(255,255,255,0.1)',
            color: '#d1d5db',
            border: '1px solid rgba(255,255,255,0.2)',
            borderRadius: '6px',
            fontSize: compact ? '0.78rem' : '0.82rem',
            minHeight: compact ? '30px' : undefined,
            cursor: 'pointer'
          }}
        >
          {t('pawnShop.btnPassOnBatch', { defaultValue: 'Leave It (Pass)' })}
        </button>
      </div>
    </div>
  );
}

function RummageTrigger({ player, onAction, rules, isTight }: JunkBinProps) {
  const { t } = useTranslation();
  if (isTight) {
    return (
      <div
        data-testid="pawn-rummage-trigger"
        className="pawn-rummage-trigger pawn-rummage-trigger--compact"
        style={{
          background: 'linear-gradient(165deg, rgba(30, 27, 22, 0.85) 0%, rgba(18, 16, 12, 0.95) 100%)',
          border: '1px dashed #f59e0b',
          borderRadius: '8px',
          padding: '6px 10px',
          marginBottom: '8px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          boxSizing: 'border-box'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, flex: 1 }}>
          <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>📦</span>
          <div style={{ minWidth: 0 }}>
            <div style={{
              color: '#fbbf24',
              fontSize: '0.82rem',
              fontWeight: 'bold',
              lineHeight: 1.2
            }}>
              {t('pawnShop.rummageTitle', { defaultValue: 'Dusty Junk Bins & Crates' })}
            </div>
            <div style={{
              color: '#9ca3af',
              fontSize: '0.68rem',
              lineHeight: 1.2
            }}>
              {t('pawnShop.rummageCompactDesc', { defaultValue: 'Dig for curios, parts & bargains (1 hr)' })}
            </div>
          </div>
        </div>

        <button
          data-testid="rummage-pawn-shop-btn"
          data-action-target="rummage-pawn-shop"
          onClick={() => player.hoursRemaining >= 1 && onAction({ type: 'rummage_pawn_shop' })}
          disabled={player.hoursRemaining < 1}
          style={{
            padding: '5px 10px',
            borderRadius: '6px',
            fontWeight: 'bold',
            fontSize: '0.78rem',
            minHeight: '30px',
            background: player.hoursRemaining >= 1 ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : '#374151',
            color: player.hoursRemaining >= 1 ? '#000' : '#6b7280',
            border: 'none',
            cursor: player.hoursRemaining >= 1 ? 'pointer' : 'not-allowed',
            boxShadow: player.hoursRemaining >= 1 ? '0 0 8px rgba(245, 158, 11, 0.3)' : 'none',
            whiteSpace: 'nowrap',
            flexShrink: 0
          }}
        >
          🔍 {rules?.helpfulUI ? t('pawnShop.actionRummageCompact', { defaultValue: 'Rummage (1 hr)' }) : t('pawnShop.actionRummageBasic', { defaultValue: 'Rummage' })}
        </button>
      </div>
    );
  }
  return (
    <div
      data-testid="pawn-rummage-trigger"
      className="pawn-rummage-trigger"
      style={{
        background: 'linear-gradient(165deg, rgba(30, 27, 22, 0.7) 0%, rgba(18, 16, 12, 0.8) 100%)',
        border: '1px dashed #f59e0b',
        borderRadius: '10px',
        padding: '14px',
        marginBottom: '16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '12px'
      }}
    >
      <div style={{ flex: 1 }}>
        <h4 style={{ color: '#fbbf24', margin: '0 0 2px 0', fontSize: '0.98rem', fontWeight: 'bold' }}>
          📦 {t('pawnShop.rummageTitle', { defaultValue: 'Dusty Junk Bins & Crates' })}
        </h4>
        <p style={{ margin: 0, fontSize: '0.80rem', color: '#9ca3af' }}>
          {t('pawnShop.rummageDesc', { defaultValue: 'Dig through unsorted bins of discarded goods and curios. You might find bargains, spare parts, or broken machinery. (Costs 1 hour, pick at most 1 item)' })}
        </p>
      </div>

      <button
        data-testid="rummage-pawn-shop-btn"
        data-action-target="rummage-pawn-shop"
        onClick={() => player.hoursRemaining >= 1 && onAction({ type: 'rummage_pawn_shop' })}
        disabled={player.hoursRemaining < 1}
        style={{
          padding: '10px 16px',
          borderRadius: '8px',
          fontWeight: 'bold',
          fontSize: '0.85rem',
          background: player.hoursRemaining >= 1 ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : '#374151',
          color: player.hoursRemaining >= 1 ? '#000' : '#6b7280',
          border: 'none',
          cursor: player.hoursRemaining >= 1 ? 'pointer' : 'not-allowed',
          boxShadow: player.hoursRemaining >= 1 ? '0 0 10px rgba(245, 158, 11, 0.3)' : 'none',
          whiteSpace: 'nowrap'
        }}
      >
        🔍 {rules?.helpfulUI ? t('pawnShop.actionRummage', { defaultValue: 'Rummage Through Bins (1 hr)' }) : t('pawnShop.actionRummageBasic', { defaultValue: 'Rummage Through Bins' })}
      </button>
    </div>
  );
}

/** Dusty bins the player can spend an hour digging through. */
export function JunkBins(props: JunkBinProps) {
  const batch = props.player.pendingPawnRummage;
  return batch && batch.length > 0
    ? <RummageResults batch={batch} {...props} />
    : <RummageTrigger {...props} />;
}
