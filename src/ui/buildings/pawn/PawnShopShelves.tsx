import { useTranslation } from 'react-i18next';
import type { ItemDef } from '../../../engine/dataLoader';
import type { PawnedItem } from '../../../engine/gameState';
import { quoteForfeitedItem, quotePawnDisplayItem } from '../../../engine/quotes';
import { getPawnStockSlotKey, isBrokenStock } from '../../../engine/shopStock';
import { PawnItemRow } from './PawnItemRow';
import { formatItemName, getHomeSpace, getShelfItemName, getShelfItemSpace, getStoredItemSpace, type PawnSectionProps } from './pawnShopView';

/** Goods the shop put on display this week. */
export function WeeklyStock({ items, isTight, ...shop }: PawnSectionProps & { items: ItemDef[]; isTight: boolean }) {
  const { t } = useTranslation();
  const { player, onAction, rules, priceContext, compact } = shop;
  const homeSpace = getHomeSpace(shop, t);
  const purchasedItemKeys = player.turnFlags?.purchasedPawnStockKeys || [];

  return (
    <div style={{ marginBottom: isTight ? '8px' : '16px' }}>
      <h4 style={{ color: 'var(--accent-cyan)', margin: isTight ? '0 0 6px 0' : '0 0 10px 0', fontSize: '0.95em' }}>
        🏷️ {t('pawnShop.weeklyStockTitle', { defaultValue: 'Weekly Pawn & Curio Stock' })}
      </h4>
      <div style={{ display: 'grid', gridTemplateColumns: isTight ? 'repeat(auto-fit, minmax(180px, 1fr))' : 'repeat(2, minmax(0, 1fr))', gap: isTight ? '6px' : '8px' }}>
        {items.map((item, idx) => {
          const slotKey = getPawnStockSlotKey(item, idx);
          const isBroken = isBrokenStock(item);
          const price = quotePawnDisplayItem(item, priceContext);
          const isSoldOut = isBroken && purchasedItemKeys.includes(slotKey);
          const space = getShelfItemSpace(item);
          const hasSpace = homeSpace.fits(space);
          const name = getShelfItemName(item, t);

          return (
            <PawnItemRow
              key={slotKey}
              itemId={item.id}
              imageAlt={name}
              name={name}
              space={space}
              hasSpace={hasSpace}
              price={isSoldOut ? t('pawnShop.soldOut', { defaultValue: 'Sold Out' }) : `$${price}`}
              enabled={player.money >= price && !isSoldOut && (!rules?.helpfulUI || hasSpace)}
              onClick={() => onAction(isBroken
                ? { type: 'buy_pawn_item', slotKey, item: { itemId: item.id } }
                : { type: 'buy', itemId: item.id })}
              actionTarget={`buy-${item.id}`}
              title={hasSpace ? undefined : homeSpace.explain(space)}
              rules={rules}
              compact={compact}
            />
          );
        })}
      </div>
    </div>
  );
}

/** Belongings that players pawned and never came back for. */
export function ForfeitedStock({ items, ...shop }: PawnSectionProps & { items: PawnedItem[] }) {
  const { t } = useTranslation();
  const { player, onAction, campaign, rules, priceContext, compact } = shop;
  const homeSpace = getHomeSpace(shop, t);

  return (
    <div style={{ marginTop: compact ? '10px' : '16px' }}>
      <h4 style={{ color: 'var(--accent-cyan)', margin: compact ? '0 0 6px 0' : '0 0 8px 0', fontSize: '0.95em' }}>
        📦 {t('pawnShop.forfeitedStockTitle', { defaultValue: 'Forfeited Second-Hand Belongings' })}
      </h4>
      <div style={{ display: 'grid', gridTemplateColumns: compact ? 'repeat(auto-fill, minmax(170px, 1fr))' : 'repeat(auto-fill, minmax(220px, 1fr))', gap: compact ? '6px' : '8px' }}>
        {items.map((item, idx) => {
          const price = quoteForfeitedItem(item, priceContext);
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
              enabled={player.money >= price && (!rules?.helpfulUI || hasSpace)}
              onClick={() => onAction({ type: 'buy_pawn_item', item })}
              actionTarget={`buy-pawn-${item.itemId}`}
              title={hasSpace ? undefined : homeSpace.explain(space)}
              rules={rules}
              compact={compact}
            />
          );
        })}
      </div>
    </div>
  );
}
