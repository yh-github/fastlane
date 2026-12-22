import type { ItemDef, CampaignBundle } from '../../../engine/dataLoader';
import type { PlayerState } from '../../../engine/gameState';
import type { PriceContext } from '../../../engine/quotes';
import { isBrokenStock } from '../../../engine/shopStock';
import { calcHousingSpaceCap, calcUsedSpace } from '../../../engine/statMath';
import type { ViewRules } from '../../../hooks/useDisplaySettings';
import type { InteractionProps } from '../types';

/** What every section of the pawn shop needs. */
export interface PawnSectionProps {
  player: PlayerState;
  onAction: InteractionProps['onAction'];
  campaign?: CampaignBundle;
  rules?: ViewRules;
  priceContext: PriceContext;
  compact: boolean;
}

type Translate = (key: string, options: Record<string, unknown>) => string;

export function formatItemName(id: string, campaign?: CampaignBundle): string {
  return campaign?.items.find(i => i.id === id)?.name ||
    id.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/** Name of an item on the shelf or in the junk bins, marked when it is broken. */
export function getShelfItemName(item: ItemDef, t: Translate): string {
  if (item.tags?.includes('rare_trinket')) return item.name;
  if (!isBrokenStock(item)) return t(`item.${item.id}`, { defaultValue: item.name });
  const rawName = item.name.replace('Broken ', '');
  return t('pawnShop.brokenItemName', {
    name: t(`item.${item.id}`, { defaultValue: rawName }),
    defaultValue: `Broken ${rawName}`
  });
}

export function getShelfItemSpace(item: ItemDef): number {
  return item.space ?? (item.id === 'spare_parts' || item.category === 'junk' ? 2 : 3);
}

/** Space a pawned or forfeited item takes up at home. */
export function getStoredItemSpace(itemDef: ItemDef | undefined): number {
  if (itemDef?.category !== 'book') return itemDef?.space ?? 3;
  if (itemDef.space === 0) return itemDef.id === 'encyclopedia' ? 20 : 10;
  return itemDef.space ?? 10;
}

export function getHomeSpace({ player, campaign, rules }: Pick<PawnSectionProps, 'player' | 'campaign' | 'rules'>) {
  const free = calcHousingSpaceCap(player, campaign) - calcUsedSpace(player, campaign, true);
  return {
    fits: (space: number) => !rules?.spaceCapping || space === 0 || space <= free,
    explain: (space: number) => `Not enough space (Requires ${space} space, you have ${Math.max(0, free)} free)`,
  };
}
