import { bestAvailableClothes } from './clothes';
import { type PlayerState, type GameRules, type GameEvent } from './gameState';
import type { ItemDef, CampaignBundle } from './dataLoader';
import { applyMentalChange, applyMoraleEffect } from './statEffects';
import { calcUsedSpace, calcHousingSpaceCap } from './statMath';
import { addApplianceCardToDeck } from './weekendEngine';
import { spendHours, canAffordAction } from './timeManager';
import { SIERRA_TICKET_WEEKS } from './sierraRules';

import type { FastFoodEatMode } from './actions/types';

export interface ShoppingResult {
  updated: PlayerState;
  success: boolean;
  message: GameEvent;
}

export function givesFastFoodSocial(item: ItemDef, rules?: Partial<GameRules>): boolean {
  if (!rules?.trackSocial) return false;
  return item.subcategory === 'fast_food' && Boolean(item.effects?.some(e => e.trigger === 'on_purchase' && e.stat === 'social' && (e.value ?? 0) > 0));
}

export function supportsFastFoodCards(item: ItemDef, rules?: Partial<GameRules>): boolean {
  return item.category === 'food' && item.subcategory === 'fast_food' && Boolean(rules?.usePhysicalMentalConditions);
}

/** Appliances and books: what a player buys once and keeps. */
export function isDurable(item: Pick<ItemDef, 'category'>): boolean {
  return item.category === 'appliance' || item.category === 'book';
}

/** Worth +2 at Socket City instead of the +1 of Z-Mart, like the microwave (scripts 208 and 211). */
const CHEERIER_WHEN_NEW = ['color_tv', 'vcr', 'stereo'];

/**
 * Happiness for buying an appliance or a book. The scripts mean to reward only the
 * first of a kind, but look for one after adding the new one, so the reward never
 * comes. The replicas keep that; QoL Improved pays it as intended. Where mental
 * condition replaces happiness, only the microwave is limited to the first.
 */
export function calcDurableHappiness(
  item: ItemDef,
  rules?: Partial<GameRules>,
  player?: Pick<PlayerState, 'inventory'>
): number {
  if (rules?.exactSierraRules && !rules.fixSierraBugs) return 0;

  const isMicrowave = item.id === 'microwave';
  const tracksHappiness = !rules?.usePhysicalMentalConditions;
  if (!isMicrowave && !tracksHappiness) return item.happinessBonus || 0;

  const isOwned = player?.inventory.appliances?.some(a => a.id === item.id) || player?.inventory.books?.includes(item.id);
  if (isOwned) return 0;
  if (item.store === 'socket_city' && (isMicrowave || CHEERIER_WHEN_NEW.includes(item.id))) return 2;
  return item.happinessBonus || (isMicrowave ? 1 : 0);
}

export function buyItem(
  player: PlayerState,
  item: ItemDef,
  rules?: Partial<GameRules>,
  campaign?: CampaignBundle,
  quantity: number = 1,
  eatMode?: FastFoodEatMode
): ShoppingResult {
  const price = item.basePrice ?? 0;
  if (player.money < price) {
    return { updated: player, success: false, message: { key: 'action.error.notEnoughMoney' } };
  }

  const isExact = Boolean(rules?.exactSierraRules);
  if (!isExact && item.id === 'computer' && player.inventory.appliances.some(a => a.id === 'computer')) {
    return { updated: player, success: false, message: { key: 'action.error.alreadyOwnComputer' } };
  }

  if (rules?.spaceCapping) {
    let itemSpace = item.space ?? 0;
    if (item.category === 'book' && itemSpace === 0) {
      itemSpace = item.id === 'encyclopedia' ? 2 : 1;
    }
    if (itemSpace > 0) {
      const currentSpace = calcUsedSpace(player, campaign, true);
      const maxSpace = calcHousingSpaceCap(player, campaign);
      if (currentSpace + itemSpace > maxSpace) {
        const housingDef = campaign?.housing?.find(h => h.id === player.currentHousingId);
        return {
          updated: player,
          success: false,
          message: {
            key: 'action.error.notEnoughSpace',
            params: {
              home: housingDef?.name || 'your home',
              item: item.name
            }
          }
        };
      }
    }
  }

  const isFastFoodItem = item.subcategory === 'fast_food';
  const effectiveEatMode: FastFoodEatMode | undefined = isFastFoodItem ? eatMode : undefined;

  if (effectiveEatMode === 'dine_in') {
    if (player.hoursRemaining !== undefined && !canAffordAction(player, 1, true)) {
      return {
        updated: player,
        success: false,
        message: {
          key: 'action.error.notEnoughTimeBuy',
          params: { name: item.name }
        }
      };
    }
  } else if (effectiveEatMode === undefined && givesFastFoodSocial(item, rules)) {
    const mealCount = player.turnFlags?.fastFoodMealsThisTurn || 0;
    if (mealCount >= 1 && player.hoursRemaining !== undefined && !canAffordAction(player, 1, true)) {
      return {
        updated: player,
        success: false,
        message: {
          key: 'action.error.notEnoughTimeBuy',
          params: { name: item.name }
        }
      };
    }
  }

  let happinessBonus = item.happinessBonus || 0;
  let mentalBonus = item.mentalBonus || 0;
  let newTurnFlags = { ...player.turnFlags };

  if (isDurable(item)) {
    happinessBonus = calcDurableHappiness(item, rules, player);
  } else if (item.id === 'dress_clothes') {
    happinessBonus = item.store === 'qt_clothing' ? 1 : (item.store === 'z_mart' ? 0 : (item.happinessBonus || 0));
  } else if (item.id === 'lottery_tickets') {
    if (rules?.usePhysicalMentalConditions) {
      happinessBonus = 0;
      mentalBonus = (item.mentalBonus ?? 1) * quantity;
    } else {
      if (!player.turnFlags?.lotteryHappinessGranted) {
        newTurnFlags.lotteryHappinessGranted = true;
      } else {
        happinessBonus = 0;
        mentalBonus = 0;
      }
    }
  } else if (item.category === 'coffee' || item.subcategory === 'coffee' || item.id === 'drip_coffee') {
    const prevIntake = player.turnFlags?.caffeineIntake || 0;
    const isFirstCoffee = prevIntake === 0;
    const unitCaffeine = item.caffeineUnits ?? 5;
    const addedCaffeine = unitCaffeine * quantity;
    const newIntake = prevIntake + addedCaffeine;

    newTurnFlags.coffeeCupsThisTurn = (newTurnFlags.coffeeCupsThisTurn || 0) + quantity;
    newTurnFlags.caffeineIntake = newIntake;

    happinessBonus = 0;
    mentalBonus = isFirstCoffee ? (item.mentalBonus ?? 2) : 0;
  } else if (item.subcategory === 'fast_food') {
    const mealCount = (newTurnFlags.fastFoodMealsThisTurn || 0) + 1;
    newTurnFlags.fastFoodMealsThisTurn = mealCount;
    if (effectiveEatMode === 'quick') {
      // Grab & Go: nourishment only, no positive relaxation/comfort bonuses
      if (happinessBonus > 0) happinessBonus = 0;
      if (mentalBonus > 0) mentalBonus = 0;
    } else if (!player.turnFlags?.fastFoodHappinessGranted) {
      newTurnFlags.fastFoodHappinessGranted = true;
    } else {
      happinessBonus = 0;
      mentalBonus = 0;
    }
  } else if (item.category === 'food' && item.subcategory !== 'fast_food' && item.subcategory !== 'canned') {
    if (!player.turnFlags?.freshFoodHappinessGranted) {
      newTurnFlags.freshFoodHappinessGranted = true;
      if (rules?.usePhysicalMentalConditions) {
        happinessBonus = rules?.enableCookingSystem ? 0 : 1;
        mentalBonus = 0;
      }
    } else {
      happinessBonus = 0;
      mentalBonus = 0;
    }
  } else if (item.category === 'junk' && (item.id === 'colas' || item.id === 'shakes' || (isExact && (item.id === 'cola' || item.id === 'shake')))) {
    if (!player.turnFlags?.drinkHappinessGranted) {
      newTurnFlags.drinkHappinessGranted = true;
    } else {
      happinessBonus = 0;
      mentalBonus = 0;
    }
  } else if (item.category === 'ticket' && item.id !== 'lottery_tickets') {
    if (rules?.usePhysicalMentalConditions) {
      const currentBonusCount = player.turnFlags?.ticketBonusCount ?? 0;
      if (currentBonusCount < 4) {
        newTurnFlags.ticketBonusCount = currentBonusCount + 1;
        newTurnFlags.ticketHappinessGranted = true;
        mentalBonus = item.mentalBonus ?? 1;
        happinessBonus = 0;
      } else {
        happinessBonus = 0;
        mentalBonus = 0;
      }
    } else if (isExact) {
      const enjoyed = player.turnFlags?.ticketKindsEnjoyed ?? [];
      if (enjoyed.includes(item.id)) happinessBonus = 0;
      else newTurnFlags.ticketKindsEnjoyed = [...enjoyed, item.id];
    } else {
      if (!player.turnFlags?.ticketHappinessGranted) {
        newTurnFlags.ticketHappinessGranted = true;
      } else {
        happinessBonus = 0;
        mentalBonus = 0;
      }
    }
  } else if (item.id === 'knick_knack' || item.subcategory === 'curio' || item.tags?.includes('curio')) {
    if (!player.turnFlags?.curioNoveltyGranted) {
      newTurnFlags.curioNoveltyGranted = true;
      if (rules?.usePhysicalMentalConditions) {
        mentalBonus = 1;
        happinessBonus = 0;
      }
    } else {
      happinessBonus = 0;
      mentalBonus = 0;
    }
  }

  let updated: PlayerState = { 
    ...player, 
    money: player.money - price,
    inventory: { ...player.inventory },
    turnFlags: newTurnFlags
  };

  if (happinessBonus !== 0) {
    if (rules) {
      updated = applyMoraleEffect(updated, happinessBonus, 'shopping_bonus', rules, campaign?.config.statRules);
    } else {
      updated.happiness = Math.max(0, Math.min(100, updated.happiness + happinessBonus));
    }
  }

  if (rules?.usePhysicalMentalConditions && mentalBonus !== 0) {
    updated = applyMentalChange(updated, mentalBonus, campaign?.config.statRules);
  }

  // Generic on_purchase item effects
  for (const effect of item.effects || []) {
    if (effect.trigger === 'on_purchase') {
      // In Advanced Cooking System, fresh groceries & canned goods apply on_eat rather than on_purchase,
      // but fast food meals apply their immediate modifiers upon purchase.
      if (rules?.enableCookingSystem && item.category === 'food' && item.subcategory !== 'fast_food') {
        continue;
      }
      // Grab & Go fast food suppresses positive Physical/Mental/Social/Happiness relaxation bonuses (keeps penalties like physical_max: -1)
      if (effectiveEatMode === 'quick' && (effect.value ?? 0) > 0 && ['physical', 'mental', 'social', 'happiness'].includes(effect.stat)) {
        continue;
      }
      if (effect.stat === 'physical_max' && rules?.usePhysicalMentalConditions) {
        const minPhys = updated.minPhysicalCondition ?? 1;
        updated.physicalConditionMax = Math.max(minPhys, (updated.physicalConditionMax ?? 50) + effect.value);
        updated.physicalCondition = Math.min(updated.physicalConditionMax, updated.physicalCondition ?? 50);
      } else if (effect.stat === 'physical' && rules?.usePhysicalMentalConditions && item.subcategory !== 'coffee' && item.category !== 'coffee') {
        const maxPhys = updated.physicalConditionMax ?? 50;
        const minPhys = updated.minPhysicalCondition ?? 1;
        updated.physicalCondition = Math.max(minPhys, Math.min(maxPhys, (updated.physicalCondition ?? 50) + effect.value));
      } else if (effect.stat === 'mental_max' && rules?.usePhysicalMentalConditions) {
        updated.mentalConditionMax = Math.max(10, (updated.mentalConditionMax ?? 50) + effect.value);
        updated.mentalCondition = Math.min(updated.mentalConditionMax, updated.mentalCondition ?? 50);
      } else if (effect.stat === 'mental' && rules?.usePhysicalMentalConditions && item.subcategory !== 'coffee' && item.category !== 'coffee') {
        updated = applyMentalChange(updated, effect.value, campaign?.config.statRules);
      } else if (effect.stat === 'happiness') {
        if (rules) {
          updated = applyMoraleEffect(updated, effect.value, 'shopping_bonus', rules, campaign?.config.statRules);
        } else {
          updated.happiness = Math.max(0, Math.min(100, updated.happiness + effect.value));
        }
      } else if (effect.stat === 'mess' && rules?.trackMess) {
        updated.mess = Math.max(0, (updated.mess || 0) + effect.value);
      } else if (effect.stat === 'social' && rules?.trackSocial) {
        updated.social = Math.max(0, (updated.social || 0) + effect.value);
      }
    }
  }

  // Note: Buying canned food incurs no immediate physical/mental penalty; penalties apply on consumption.

  if (rules?.usePhysicalMentalConditions && !rules?.enableCookingSystem && item.category === 'food' && item.subcategory !== 'fast_food' && item.subcategory !== 'canned' && item.subcategory !== 'coffee' && !player.turnFlags?.freshFoodHappinessGranted) {
    const maxPhys = updated.physicalConditionMax ?? 50;
    updated.physicalCondition = Math.min(maxPhys, (updated.physicalCondition ?? 50) + 1);
  }

  if (rules?.usePhysicalMentalConditions && (item.category === 'coffee' || item.subcategory === 'coffee' || item.id === 'drip_coffee')) {
    const prevIntake = player.turnFlags?.caffeineIntake || 0;
    const isFirstCoffee = prevIntake === 0;
    if (isFirstCoffee) {
      const physBonus = 1;
      const maxPhys = updated.physicalConditionMax ?? 50;
      updated.physicalCondition = Math.min(maxPhys, (updated.physicalCondition ?? 50) + physBonus);
    }
  }

  switch (item.category) {
    case 'food':
      if (item.subcategory === 'fast_food') {
        const mealCount = newTurnFlags.fastFoodMealsThisTurn || 1;
        const costsSitDownHour =
          effectiveEatMode === 'dine_in' ||
          (effectiveEatMode === undefined && givesFastFoodSocial(item, rules) && mealCount > 1);
        if (costsSitDownHour && updated.hoursRemaining !== undefined) {
          updated = spendHours(updated, 1);
        }
        if (rules?.enableCookingSystem) {
          // In cooking system, eating at fast food restaurant immediately feeds player for this turn
          newTurnFlags.hasEaten = true;
          updated.nutritionTier = 'fast_food';
          newTurnFlags.mealPreparedThisTurn = 'fast_food';
        }
        updated.inventory.fastFoodItems = [...(updated.inventory.fastFoodItems || []), { itemId: item.id, happinessBonus: item.happinessBonus }];
      } else if (item.subcategory === 'canned') {
        updated.inventory.cannedFoodUnits = (updated.inventory.cannedFoodUnits || 0) + (item.units || 1);
      } else if (item.subcategory === 'coffee') {
        // Coffee is drunk immediately
      } else {
        updated.inventory.freshFoodUnits += (item.units || 1) * quantity;
      }
      break;
    case 'coffee':
      // Coffee is drunk immediately (does not count as food/eating)
      break;
    case 'clothes':
      if (item.subcategory === 'casual') updated.inventory.casualClothesWeeks += (item.weeks || 4);
      if (item.subcategory === 'dress') updated.inventory.dressClothesWeeks += (item.weeks || 4);
      if (item.subcategory === 'business') updated.inventory.businessClothesWeeks += (item.weeks || 4);
      
      if (rules?.autoEquipBestClothes) {
        updated.inventory.selectedClothes = bestAvailableClothes(updated.inventory);
      }
      if (isExact) updated.nakedTurns = 0;
      break;
    case 'appliance': {
      const source = (item.store as 'socket_city' | 'z_mart' | 'pawnshop') || 'z_mart';
      const isNew = source === 'socket_city';
      const existingItems = updated.inventory.appliances.filter(a => a.id === item.id);
      const hasAnyNew = isNew || existingItems.some(a => a.condition === 'new');
      const itemCondition: 'new' | 'used' = hasAnyNew ? 'new' : 'used';

      // If any copy is new, all copies of this appliance keep the 'new' condition
      const updatedAppliances = updated.inventory.appliances.map(a => {
        if (a.id === item.id && hasAnyNew) {
          return { ...a, condition: 'new' as const };
        }
        return a;
      });

      updated.inventory.appliances = [...updatedAppliances, {
        id: item.id,
        purchasePrice: price,
        purchaseSource: source,
        condition: itemCondition
      }];
      if (rules?.alternativeWeekends && updated.weekendDecks) {
        updated = addApplianceCardToDeck(updated, item.id);
      }
      break;
    }
    case 'book':
      const hadAllBooksBefore = player.inventory.books?.includes('dictionary') &&
                                player.inventory.books?.includes('encyclopedia') &&
                                player.inventory.books?.includes('atlas');
      if (!updated.inventory.books.includes(item.id)) {
        updated.inventory.books = [...updated.inventory.books, item.id];
      }
      const hasAllBooksNow = updated.inventory.books.includes('dictionary') &&
                             updated.inventory.books.includes('encyclopedia') &&
                             updated.inventory.books.includes('atlas');
      if (!hadAllBooksBefore && hasAllBooksNow) {
        updated.turnFlags = { ...updated.turnFlags, bookSetCompletedThisTurn: true };
      }
      break;
    case 'ticket': {
      const added = isExact ? SIERRA_TICKET_WEEKS : 1;
      if (item.id === 'lottery_tickets') {
        updated.inventory.lotteryTickets += 10 * quantity;
      } else if (item.id === 'baseball_tickets') {
        updated.inventory.tickets = { ...updated.inventory.tickets, baseball: updated.inventory.tickets.baseball + added };
      } else if (item.id === 'theatre_tickets') {
        updated.inventory.tickets = { ...updated.inventory.tickets, theatre: updated.inventory.tickets.theatre + added };
      } else if (item.id === 'concert_tickets') {
        updated.inventory.tickets = { ...updated.inventory.tickets, concert: updated.inventory.tickets.concert + added };
      }
      break;
    }
    case 'junk':
      if (item.id === 'knick_knack') {
        updated.inventory.uninspectedKnickKnacks = (updated.inventory.uninspectedKnickKnacks || 0) + 1;
      } else if (item.id === 'spare_parts') {
        updated.inventory.spareParts = (updated.inventory.spareParts || 0) + 1;
      }
      break;
  }

  const messageParams: Record<string, any> = { itemName: item.name, itemId: item.id };
  if (!rules?.usePhysicalMentalConditions && happinessBonus !== 0) {
    messageParams.happinessBonus = happinessBonus;
  }
  if (rules?.usePhysicalMentalConditions && mentalBonus !== 0) {
    messageParams.mentalBonus = mentalBonus;
  }
  return { updated, success: true, message: { key: 'action.buy', params: messageParams } };
}
