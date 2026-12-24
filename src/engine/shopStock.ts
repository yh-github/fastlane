/**
 * shopStock.ts — What each shop has on its shelves this week.
 *
 * The stock is a pure function of the campaign, week, player and game seed, so the
 * engine can check a purchase against exactly what the UI displayed.
 */
import { type BuildingDef, type CampaignBundle, type ItemDef, getCampaignShopItemIds } from './dataLoader';
import type { GameState } from './gameState';
import { CURIO_CATALOG } from './curioCatalog';
import { calcDurableHappiness, isDurable } from './shoppingEngine';

/** The seed that decides each week's shop displays. */
export function getShopSeed(state: Pick<GameState, 'gameSeed' | 'rngState'>): number | undefined {
  return state.gameSeed ?? state.rngState;
}

/** Identifies one slot of the pawn shop's weekly display. */
export function getPawnStockSlotKey(item: Pick<ItemDef, 'id' | 'name'>, index: number): string {
  return `${item.id}_${item.name}_${index}`;
}

export function isBrokenStock(item: Pick<ItemDef, 'tags'>): boolean {
  return Boolean(item.tags?.includes('broken'));
}

export function getPawnShopWeeklyStock(
  campaign: CampaignBundle,
  turn: number,
  playerId: string,
  gameSeed?: number
): ItemDef[] {
  const seedPrefix = ((gameSeed ?? 0) % 233280) * 10007;
  let seed = (seedPrefix + turn * 7919 + (playerId.charCodeAt(playerId.length - 1) || 0) * 104729) % 233280;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  const EXCLUDED_BROKEN_APPLIANCES = new Set(['computer', 'hot_tub', 'refrigerator', 'freezer']);
  const shopItemIds = getCampaignShopItemIds(campaign);
  const appliances = (campaign.items || []).filter(
    i => i.category === 'appliance' && (i.basePrice || 0) <= 500 && !EXCLUDED_BROKEN_APPLIANCES.has(i.id) && (!shopItemIds || shopItemIds.has(i.id))
  );
  const stock: ItemDef[] = [];
  let hasBrokenAppliance = false;

  for (let i = 0; i < 6; i++) {
    const roll = random();
    // Broken appliance: rarer spawn, strictly at most 1 per week (checked on slot 0)
    if (i === 0 && !hasBrokenAppliance && appliances.length > 0 && roll < 0.35) {
      hasBrokenAppliance = true;
      const app = appliances[Math.floor(random() * appliances.length)];
      const discountedPrice = Math.max(10, Math.floor((app.basePrice || 100) * 0.3));
      stock.push({
        id: app.id,
        name: `Broken ${app.name}`,
        category: 'appliance',
        subcategory: app.subcategory,
        basePrice: discountedPrice,
        space: app.space || 3,
        happinessBonus: 0,
        tags: ['broken', 'used']
      });
    } else if (roll < 0.70) {
      // Curio from CURIO_CATALOG (most of them)
      const curioIdx = Math.floor(random() * CURIO_CATALOG.length);
      const curio = CURIO_CATALOG[curioIdx] || CURIO_CATALOG[0];
      stock.push({
        id: 'knick_knack',
        name: curio.name,
        category: 'junk',
        subcategory: 'curio',
        basePrice: 10,
        space: 2,
        happinessBonus: 1,
        tags: [curio.id, 'curio']
      });
    } else {
      // Spare parts
      stock.push({
        id: 'spare_parts',
        name: 'Box of Spare Parts',
        category: 'junk',
        subcategory: 'parts',
        basePrice: 15,
        space: 2,
        happinessBonus: 0
      });
    }
  }

  return stock;
}

export function getAvailableItemsForBuilding(
  building: BuildingDef,
  campaign: CampaignBundle,
  turn: number,
  playerId: string,
  gameSeed?: number
): ItemDef[] {
  // Pawn Shop weekly rotating stock of ~6 items (curios, spare parts, and broken appliances)
  if (building.id === 'pawn_shop' || building.archetype === 'pawnshop') {
    return getPawnShopWeeklyStock(campaign, turn, playerId, gameSeed);
  }

  let itemsHere = (building.inventory || [])
    .map(inv => {
      const baseItem = campaign.items.find(i => i.id === inv.itemId);
      if (!baseItem) return null;
      const listed = { ...baseItem, store: building.id, happinessBonus: inv.happinessBonusOverride ?? baseItem.happinessBonus };
      const happinessBonus = isDurable(baseItem)
        ? calcDurableHappiness(listed, campaign.config?.gameRules)
        : listed.happinessBonus;
      return {
        ...baseItem,
        name: inv.nameOverride ?? baseItem.name,
        weeks: inv.weeksOverride ?? baseItem.weeks,
        happinessBonus,
        basePrice: inv.priceOverride ?? baseItem.basePrice ?? 0
      };
    })
    .filter(Boolean) as ItemDef[];

  // Z-Mart & Discount Store randomization (show 6 items consistently per week per player)
  if ((building.id === 'z_mart' || building.id === 'discount_and_pawn' || building.archetype === 'discount_and_pawn') && itemsHere.length > 6) {
    const seedPrefix = ((gameSeed ?? 0) % 233280) * 10007;
    let seed = (seedPrefix + turn * 1337 + (playerId.charCodeAt(playerId.length - 1) || 0) * 12345) % 233280;
    const random = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    
    let shuffled = [...itemsHere];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    itemsHere = shuffled.slice(0, 6);
  }

  return itemsHere;
}
