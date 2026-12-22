import type { PlayerState } from './gameState';

export type ClothesTier = 'casual' | 'dress' | 'business' | 'none';

/** The best clothes with any wear left. */
export function bestAvailableClothes(inventory: PlayerState['inventory']): ClothesTier {
  if (inventory.businessClothesWeeks > 0) return 'business';
  if (inventory.dressClothesWeeks > 0) return 'dress';
  if (inventory.casualClothesWeeks > 0) return 'casual';
  return 'none';
}
