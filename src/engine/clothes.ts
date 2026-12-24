import type { PlayerState } from './gameState';

export type ClothesTier = 'casual' | 'dress' | 'business' | 'none';

/** The best clothes with any wear left. */
export function bestAvailableClothes(inventory: PlayerState['inventory']): ClothesTier {
  if (inventory.businessClothesWeeks > 0) return 'business';
  if (inventory.dressClothesWeeks > 0) return 'dress';
  if (inventory.casualClothesWeeks > 0) return 'casual';
  return 'none';
}

/** The selected clothes or, once those are worn out, what the player falls back to. */
export function resolveWornClothes(inventory: PlayerState['inventory'] | undefined): ClothesTier | undefined {
  const selected = inventory?.selectedClothes;
  if (!inventory || !selected || selected === 'none') return selected;
  const fallbacks: Record<typeof selected, Array<'casual' | 'dress' | 'business'>> = {
    business: ['business', 'dress', 'casual'],
    dress: ['dress', 'business', 'casual'],
    casual: ['casual', 'dress', 'business'],
  };
  return fallbacks[selected].find(tier => inventory[`${tier}ClothesWeeks`] > 0) ?? 'none';
}
