import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { listPawnableItems, quotePawnValue, quoteRedeem } from '../../../engine/quotes';
import { PawnItemRow } from './PawnItemRow';
import { formatItemName, getHomeSpace, getStoredItemSpace, type PawnSectionProps } from './pawnShopView';

function ItemList({ title, emptyText, compact, isFirst, children }: {
  title: string;
  emptyText: string;
  compact: boolean;
  isFirst?: boolean;
  children: ReactNode[];
}) {
  const topMargin = isFirst ? (compact ? '8px' : '12px') : (compact ? '12px' : '20px');
  return (
    <>
      <h4 style={{ color: 'var(--accent-cyan)', margin: `${topMargin} 0 ${compact ? '4px' : '8px'} 0`, fontSize: compact ? '0.85em' : '0.95em' }}>
        {title}
      </h4>
      {children.length === 0 ? (
        <p style={{ fontSize: compact ? '11px' : '12px', fontStyle: 'italic', color: '#888' }}>{emptyText}</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: compact ? 'repeat(auto-fill, minmax(170px, 1fr))' : 'repeat(auto-fill, minmax(220px, 1fr))', gap: compact ? '4px' : '8px' }}>
          {children}
        </div>
      )}
    </>
  );
}

/** Appliances and books the player can leave for cash. */
export function PawnableItems({ player, onAction, campaign, rules, priceContext, compact }: PawnSectionProps) {
  const { t } = useTranslation();
  return (
    <ItemList
      title={t('pawnShop.sellTitle', { defaultValue: 'Sell Items (40% Value)' })}
      emptyText={t('pawnShop.noSell', { defaultValue: 'You have no durables to pawn.' })}
      compact={compact}
      isFirst
    >
      {listPawnableItems(player, campaign).map((item, idx) => (
        <PawnItemRow
          key={idx}
          itemId={item.id}
          imageAlt={item.id}
          name={t(`item.${item.id}`, { defaultValue: formatItemName(item.id, campaign) })}
          brokenLabel={item.isBroken ? t('pawnShop.brokenTag', { defaultValue: 'Broken — 25%' }) : undefined}
          space={campaign?.items.find(i => i.id === item.id)?.space ?? ('isBook' in item && item.isBook ? 10 : 3)}
          price={`+$${quotePawnValue(item, priceContext)}`}
          priceColor="#2ecc71"
          onClick={() => onAction({ type: 'pawn_item', item })}
          actionTarget={`pawn-${item.id}`}
          rules={rules}
          compact={compact}
          dense
        />
      ))}
    </ItemList>
  );
}

/** Pawned items the player can still buy back. */
export function RedeemableItems(shop: PawnSectionProps) {
  const { t } = useTranslation();
  const { player, onAction, campaign, rules, priceContext, compact } = shop;
  const homeSpace = getHomeSpace(shop, t);
  return (
    <ItemList
      title={t('pawnShop.buyTitle', { defaultValue: 'Buy Back (50% Value)' })}
      emptyText={t('pawnShop.noBuy', { defaultValue: 'You have no items pawned.' })}
      compact={compact}
    >
      {(player.inventory.pawnedItems || []).map((item, idx) => {
        const price = quoteRedeem(item, priceContext);
        const space = getStoredItemSpace(campaign?.items.find(i => i.id === item.itemId));
        const hasSpace = homeSpace.fits(space);
        return (
          <PawnItemRow
            key={idx}
            itemId={item.itemId}
            imageAlt={item.itemId}
            name={t(`item.${item.itemId}`, { defaultValue: formatItemName(item.itemId, campaign) })}
            brokenLabel={item.isBroken ? t('pawnShop.brokenTagShort', { defaultValue: 'Broken' }) : undefined}
            space={space}
            hasSpace={hasSpace}
            price={`-$${price}`}
            priceColor="#e74c3c"
            enabled={player.money >= price && hasSpace}
            onClick={() => onAction({ type: 'redeem_item', item })}
            actionTarget={`redeem-${item.itemId}`}
            title={hasSpace ? undefined : homeSpace.explain(space)}
            rules={rules}
            compact={compact}
            dense
          />
        );
      })}
    </ItemList>
  );
}
