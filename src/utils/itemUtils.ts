import type { TFunction } from 'i18next';
import { translateEngineText } from '../locales/engineText';

export function getItemDisplayName(
  itemId: string,
  itemDef?: { name?: string } | null,
  t?: TFunction,
  isAdvanced?: boolean,
  isAdvancedStores?: boolean
): string {
  if (isAdvancedStores && (itemId === 'food_1week' || itemDef?.name === 'Food for 1 Week')) {
    if (t) {
      return t('item.groceries_bulk', { defaultValue: 'Fresh Groceries (1-12 Wks)' });
    }
    return 'Fresh Groceries (1-12 Wks)';
  }

  if (itemId === 'canned_food' || (isAdvanced && (itemId === 'dog_food' || itemDef?.name === 'Canned Mystery Meat'))) {
    if (t) {
      return t('item.canned_food', { defaultValue: t('item.dog_food_advanced', { defaultValue: itemDef?.name || 'Canned Mystery Meat' }) });
    }
    return itemDef?.name || 'Canned Mystery Meat';
  }

  if (itemDef?.name) {
    const slug = itemDef.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_');
    if (slug !== itemId) {
      if (t) {
        // The text of this id only fits when the campaign uses the usual name for it
        if (t(`item.${itemId}`, { lng: 'en', defaultValue: '' }) === itemDef.name) return t(`item.${itemId}`);
        return t(`item.${slug}`,{ defaultValue: translateEngineText(t, itemDef.name) });
      }
      return itemDef.name;
    }
  }

  if (t) {
    return t(`item.${itemId}`, { defaultValue: itemDef?.name || itemId });
  }

  return itemDef?.name || itemId;
}

export function getItemImagePath(itemId: string): string {
  if (itemId === 'crt_tv') return '/assets/raw_images/color_tv.png';
  if (itemId === 'canned_food') return '/assets/raw_images/dog_food.png';
  if (itemId === 'scurvy_slaw') return '/assets/raw_images/fries.png';
  if (itemId === 'buccaneer_stew') return '/assets/raw_images/cheeseburger.png';
  if (itemId === 'kraken_burger') return '/assets/raw_images/astro_chicken.png';
  return `/assets/raw_images/${itemId}.png`;
}
