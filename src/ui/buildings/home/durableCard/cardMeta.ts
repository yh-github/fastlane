import React from 'react';
import type { TFunction } from 'i18next';
import type { CampaignBundle, ItemDef } from '../../../../engine/dataLoader';
import {
  type PlayerState,
  type GameRules,
  type OwnedAppliance,
  calcCurioScaledLifestyle,
  LIFESTYLE_CURIO_MAX_COUNT,
} from '../../../../engine/gameState';
import type { FastFoodEatMode } from '../../../../engine/actions/types';
import type { ActionPreview } from '../../../../engine/actionPreview';
import { calcCaffeineBuffer, hasHighCoffeeIntake, getRobotVacuumStatus } from '../../../../engine/statMath';
import { calcDurableHappiness, isDurable } from '../../../../engine/shoppingEngine';
import { MessIcon } from '../../../icons/MessIcon';
import { scopedTranslate } from '../../../scopedTranslate';
import { DEFAULT_APPLIANCE_SPACE } from '../durableDescriptions';

export interface EffectBadge {
  label: React.ReactNode;
  isOneTime?: boolean;
}

export interface OnBuyModifier {
  label: string;
  icon: string;
}

export const formatDelta = (val: number) => (val > 0 ? `+${val}` : `${val}`);

/** The name of the outfit a player wears, in lower case in English. */
export function getOutfitName(player: PlayerState | undefined, t: TFunction): string {
  const outfit = player?.inventory.selectedClothes || 'none';
  return t(`inventoryModal.${outfit}`, { defaultValue: outfit });
}

/** Happiness an item gives when bought; with a player, only if they don't own one already. */
function calcBuyHappiness(itemDef?: ItemDef, rules?: GameRules, player?: PlayerState): number {
  if (!itemDef || rules?.usePhysicalMentalConditions) return 0;
  return isDurable(itemDef) ? calcDurableHappiness(itemDef, rules, player) : itemDef.happinessBonus;
}

export function computeOwnershipSummary(params: {
  itemId: string;
  itemDef?: ItemDef;
  durable?: { id: string; isBook?: boolean; applianceData?: OwnedAppliance; isOwned?: boolean };
  player?: PlayerState;
  isWardrobe: boolean;
  isCoffee: boolean;
  isSpareParts: boolean;
  isCurio: boolean;
  totalCurios: number;
  rules?: GameRules;
  t: TFunction;
}): { ownedCount: number; isOwned: boolean; ownershipDetailText: string } {
  const { itemId, itemDef, durable, player, isWardrobe, isCoffee, isSpareParts, isCurio, totalCurios, rules, t } = params;
  const say = scopedTranslate(t, 'itemCard');
  const notOwned = t('storeFront.notOwned', { defaultValue: 'Not Owned' });
  const owned = `✓ ${t('storeFront.owned', { defaultValue: 'Owned' })}`;
  const sayOwned = (count: number) => say('ownedCount', `Owned: ${count}`, { count });

  if (isWardrobe) {
    const outfit = getOutfitName(player, t);
    return { isOwned: true, ownedCount: 1, ownershipDetailText: say('wearing', `Wearing: ${outfit}`, { outfit }) };
  }
  if (itemDef?.category === 'book' || durable?.isBook) {
    const isOwned = Boolean(player?.inventory.books.includes(itemId));
    return {
      isOwned,
      ownedCount: isOwned ? 1 : 0,
      ownershipDetailText: isOwned ? owned : notOwned,
    };
  }
  if (itemDef?.category === 'appliance' || (!itemDef && !durable?.isBook && DEFAULT_APPLIANCE_SPACE[itemId] && !isSpareParts && !isCurio && !isWardrobe)) {
    const ownedList = player?.inventory.appliances.filter(a => a.id === itemId) || [];
    const ownedCount = ownedList.length;
    const isOwned = ownedCount > 0;
    const broken = ownedList.filter(a => a.isBroken).length;
    return {
      isOwned,
      ownedCount,
      ownershipDetailText: isOwned
        ? (broken > 0 ? say('ownedBroken', `Owned: ${ownedCount} (${broken} broken)`, { count: ownedCount, broken }) : sayOwned(ownedCount))
        : notOwned,
    };
  }
  if (itemDef?.category === 'clothes') {
    let weeks = 0;
    if (itemId === 'casual_clothes') weeks = player?.inventory.casualClothesWeeks || 0;
    else if (itemId === 'dress_clothes') weeks = player?.inventory.dressClothesWeeks || 0;
    else if (itemId === 'business_suit') weeks = player?.inventory.businessClothesWeeks || 0;
    const isOwned = weeks > 0;
    return {
      isOwned,
      ownedCount: weeks,
      ownershipDetailText: isOwned ? say('ownedWeeks', `✓ Owned (${weeks} wks left)`, { weeks }) : notOwned,
    };
  }
  if (isCoffee) {
    const cups = player?.turnFlags?.coffeeCupsThisTurn ?? Math.floor((player?.turnFlags?.caffeineIntake || 0) / 5);
    const buffer = calcCaffeineBuffer(player, rules);
    return {
      isOwned: false,
      ownedCount: cups,
      ownershipDetailText: cups > 0
        ? say('cups', `☕ Cups this week: ${cups} (Buffer +${buffer}/10)`, { cups, buffer })
        : say('consumedAtOnce', '☕ Consumed immediately'),
    };
  }
  if (itemDef?.category === 'food') {
    if (itemDef.subcategory === 'fast_food') {
      const ownedCount = player?.inventory.fastFoodItems.filter(f => f.itemId === itemId).length || 0;
      return {
        isOwned: ownedCount > 0,
        ownedCount,
        ownershipDetailText: ownedCount > 0
          ? say('inInventory', `In Inventory: ${ownedCount}`, { count: ownedCount })
          : say('noneOwned', 'None Owned'),
      };
    }
    if (itemDef.subcategory === 'canned') {
      const ownedCount = player?.inventory.cannedFoodUnits || 0;
      return {
        isOwned: ownedCount > 0,
        ownedCount,
        ownershipDetailText: say('inPantry', `In Pantry: ${ownedCount} units`, { count: ownedCount }),
      };
    }
    const ownedCount = player?.inventory.freshFoodUnits || 0;
    return {
      isOwned: ownedCount > 0,
      ownedCount,
      ownershipDetailText: say('inStorage', `In Storage: ${ownedCount} units`, { count: ownedCount }),
    };
  }
  if (isSpareParts) {
    const ownedCount = player?.inventory.spareParts || 0;
    return {
      isOwned: durable?.isOwned !== false && ownedCount > 0,
      ownedCount,
      ownershipDetailText: say('ownedBoxes', `Owned: ${ownedCount} box(es)`, { count: ownedCount }),
    };
  }
  if (isCurio) {
    return {
      isOwned: durable?.isOwned !== false && totalCurios > 0,
      ownedCount: totalCurios,
      ownershipDetailText: say('ownedCurios', `Owned: ${totalCurios} curio(s)`, { count: totalCurios }),
    };
  }
  if (itemDef?.category === 'ticket') {
    const ownedCount = itemId === 'lottery_ticket'
      ? (player?.inventory.lotteryTickets || 0)
      : ((player?.inventory.tickets as any)?.[itemId] || 0);
    return {
      isOwned: ownedCount > 0,
      ownedCount,
      ownershipDetailText: say('ownedTickets', `Owned: ${ownedCount} ticket(s)`, { count: ownedCount }),
    };
  }
  const isOwned = durable ? durable.isOwned !== false : false;
  return {
    isOwned,
    ownedCount: isOwned ? 1 : 0,
    ownershipDetailText: isOwned ? owned : notOwned,
  };
}

export function buildEffectBadges(params: {
  itemId: string;
  itemDef?: ItemDef;
  player?: PlayerState;
  campaign?: CampaignBundle;
  rules?: GameRules;
  isBook: boolean;
  isCoffee: boolean;
  isSpareParts: boolean;
  isCurio: boolean;
  isOwned: boolean;
  isBroken: boolean;
  hasAllBooks: boolean;
  totalCurios: number;
  isVcrWithoutTv: boolean;
  t: TFunction;
}): EffectBadge[] {
  const {
    itemId, itemDef, player, campaign, rules, isBook, isCoffee, isSpareParts,
    isCurio, isOwned, isBroken, hasAllBooks, totalCurios, isVcrWithoutTv, t,
  } = params;
  const say = scopedTranslate(t, 'itemEffect');

  const effectBadges: EffectBadge[] = [];
  const add = (label: React.ReactNode) => effectBadges.push({ label });
  const buyHappiness = calcBuyHappiness(itemDef, rules);
  const addBuyHappiness = () => {
    if (!buyHappiness) return;
    const amount = formatDelta(buyHappiness);
    effectBadges.push({ label: say('oneTime', `🎁 One-time: ${amount} 😊 on buy`, { amount }), isOneTime: true });
  };
  const sayOnRelax = (amount: string) => say('onRelax', `${amount} On Relax`, { amount });
  const sayOnSocialize = (amount: string) => say('onSocialize', `${amount} On Socialize`, { amount });

  if (itemId === 'refrigerator') {
    add(say('fridge', '🧊 Preserves up to 6 Fresh Food/turn'));
  } else if (itemId === 'freezer') {
    if (rules?.enableCookingSystem) {
      add(say('freezerAlone', '🧊 Stores 6 Food Standalone (12 with Refrigerator)'));
      add(say('freezerThaw', '⏳ Standalone Thaw: +0.5h w/ Micro, +1h Stove, 3h Cold'));
    } else {
      add(say('freezerWithFridge', '🧊 Stores up to 12 Food (Needs Refrigerator)'));
    }
    addBuyHappiness();
  } else if (itemId === 'stove') {
    if (rules?.enableCookingSystem) {
      add(say('stoveCook', '🍳 Cook Fresh: +1.5 💪, +2 🧠 (2.5h, +2 Mess)'));
      add(say('stoveMicrowave', '⚡ With Microwave: 1.5h prep, +1 Mess'));
    } else if (!rules?.usePhysicalMentalConditions) {
      add(say('stoveHappiness', '🍳 +1 😊/turn'));
    } else if (!itemDef?.effects || itemDef.effects.length === 0) {
      add(sayOnRelax('+1 💪'));
    }
  } else if (itemId === 'microwave') {
    if (rules?.enableCookingSystem) {
      add(say('microwaveFresh', '⚡ Microwave Fresh: +0.5 💪, +1 🧠 (1h, 0 💪 cost)'));
      add(say('microwavePrep', '⏱️ Cuts Stove & Canned Prep Time & -1 Mess'));
      add(say('microwaveThaw', '🧊 Speeds Freezer Thaw (1.5h Micro, 2h Stove)'));
    } else if (!rules?.usePhysicalMentalConditions) {
      add(say('microwaveHappiness', '⚡ +1 😊/turn'));
    } else if (!itemDef?.effects || itemDef.effects.length === 0) {
      add(sayOnRelax('+1 💪'));
      add(sayOnSocialize('+1 👥'));
    }
  } else if (itemId === 'dishwasher') {
    add(say('dishwasherMess', '🍽️ Zero Mess from Cooking & Canned Meals'));
    add(say('dishwasherParty', '🎉 -33% Party Mess When Hosting Guests'));
  } else if (itemId === 'robot_vacuum') {
    add(say('vacuumCleans', '🤖 Auto-Cleans up to 4 Mess/turn (0h, 0 💪)'));
    add(say('vacuumNeeds', '⚠️ Needs Mess ≤ 20 & ≥ 5 Free Space'));
    if (isOwned && !isBroken && player) {
      const vacStatus = getRobotVacuumStatus(player, campaign, rules);
      if (vacStatus.isBlocked) {
        const reasons = [
          vacStatus.isMessBlocked ? say('vacuumMess', 'Mess > 20') : null,
          vacStatus.isSpaceBlocked ? say('vacuumSpace', '< 5 Free Space') : null,
        ].filter(Boolean).join(' & ');
        add(say('vacuumBlocked', `🚨 Currently Blocked (${reasons})`, { reasons }));
      }
    }
  } else if (itemId === 'computer') {
    add(say('computerStudy', '🎓 Bonus Study Credit (-1 Lesson)'));
    add(say('computerIncome', '💻 Freelance Income ($10–$150/turn chance)'));
    addBuyHappiness();
  } else if (itemId === 'hot_tub') {
    add(say('hotTub', '🛁 Prevents relaxation collapse'));
    addBuyHappiness();
  }

  if (isBook && (itemId === 'dictionary' || itemId === 'encyclopedia' || itemId === 'atlas')) {
    add(hasAllBooks
      ? say('booksActive', '📚 3-Book Synergy: -1 Lesson (Active)')
      : say('booksInactive', '📚 3-Book Synergy: -1 Lesson (Needs All 3)'));
  }

  if (itemDef?.effects && !((rules?.enableCookingSystem || !rules?.usePhysicalMentalConditions) && (itemId === 'stove' || itemId === 'microwave'))) {
    for (const eff of itemDef.effects) {
      const amount = formatDelta(eff.value);
      if (eff.trigger === 'on_relax') {
        if (eff.stat === 'physical') add(sayOnRelax(`${amount} 💪`));
        else if (eff.stat === 'mental') add(sayOnRelax(`${amount} 🧠`));
        else if (eff.stat === 'mess') {
          add(React.createElement(
            'span',
            { style: { display: 'inline-flex', alignItems: 'center', gap: '3px' } },
            `${amount} `,
            React.createElement(MessIcon),
            ` ${say('relaxSuffix', 'On Relax')}`
          ));
        }
      } else if (eff.trigger === 'on_socialize') {
        if (eff.stat === 'social') add(sayOnSocialize(`${amount} 👥`));
      } else if (eff.trigger === 'continuous' && eff.stat === 'mental_max') {
        add(say('maxMental', `${amount} Max 🧠 (Continuous)`, { amount }));
      } else if (eff.trigger === 'turn_start') {
        const gain = `${amount} ${eff.stat === 'physical' ? '💪' : '🧠'}`;
        add(say('everyTurn', `${gain} Every Turn`, { amount: gain }));
      }
    }
  }

  if (
    itemId !== 'freezer' &&
    itemId !== 'stove' &&
    itemId !== 'microwave' &&
    itemId !== 'computer' &&
    itemId !== 'hot_tub' &&
    !effectBadges.some(b => b.isOneTime)
  ) {
    addBuyHappiness();
  }

  if (isCoffee) {
    const itemCaffeine = itemDef?.caffeineUnits ?? 5;
    add(say('coffeeBuffer', `☕ +${itemCaffeine} Mistake Buffer per cup (max +10)`, { amount: itemCaffeine }));

    const intake = player?.turnFlags?.caffeineIntake ?? 0;
    const cups = player?.turnFlags?.coffeeCupsThisTurn ?? Math.floor(intake / 5);
    if (intake === 0) {
      effectBadges.push({ label: say('coffeeFirst', '🎁 1st Cup: +1 💪, +2 🧠 Comfort Boost'), isOneTime: true });
    } else {
      add(say('coffeeClaimed', '☕ 1st-cup boost already claimed this week'));
    }

    if (rules?.enableCaffeineSystem) {
      const curBuf = calcCaffeineBuffer(player, rules);
      const newIntake = intake + itemCaffeine;
      const newCups = cups + 1;
      const newBuf = Math.min(10, newIntake);
      const alreadyHigh = hasHighCoffeeIntake(player, rules);

      if (rules?.helpfulUI) {
        if (curBuf >= 10) {
          add(say('bufferFull', '🛡️ Mistake Buffer already at max (+10)'));
        } else {
          add(say('bufferChange', `🛡️ Mistake Buffer: +${curBuf} → +${newBuf}`, { from: curBuf, to: newBuf }));
        }

        if (alreadyHigh) {
          add(say('sprintUnlocked', '🔥 Weekend Sprint already unlocked (-1 💪, -2 🧠)'));
        } else if (newCups >= 2 || newIntake >= 10) {
          add(say('sprintUnlocks', '🔥 Unlocks Weekend Sprint (-1 💪, -2 🧠)'));
        } else {
          add(say('sprintHint', '🔥 Drink 2 cups this week to unlock Weekend Sprint'));
        }
      }
    }
  }

  if (isSpareParts) {
    add(say('partsRepair', '+20% to +30% DIY Repair'));
  }
  if (isCurio) {
    if (rules?.usePhysicalMentalConditions) {
      const curioLifestyle = calcCurioScaledLifestyle(totalCurios || 1, campaign);
      const maxCurioLifestyle = calcCurioScaledLifestyle(LIFESTYLE_CURIO_MAX_COUNT, campaign);
      add(say('curioLifestyle', `🏺 Lifestyle Synergy (+${curioLifestyle})`, { amount: curioLifestyle }));
      add(say('curioDiminishing', `📈 Diminishing up to ${LIFESTYLE_CURIO_MAX_COUNT} Curios (Max +${maxCurioLifestyle})`, { count: LIFESTYLE_CURIO_MAX_COUNT, max: maxCurioLifestyle }));
      add(say('curioNovelty', '+1 🧠 Turn Novelty (First Curio)'));
      add(say('curioAppraisal', '🎲 Weekend Appraisal (Decor/Mental/Cash)'));
    } else {
      add(say('curioHappiness', '+1 😊 Happiness'));
      add(say('curioCollection', '🏺 Curio Collection'));
    }
  }

  if (itemId === 'vcr' && isVcrWithoutTv && rules?.usePhysicalMentalConditions) {
    add(say('vcrNeedsTv', '⚠️ Requires TV (Inactive)'));
  }

  if (itemDef?.category === 'food' && itemDef.subcategory === 'canned') {
    add(say('cannedEat', '🥫 On Eat: -1 Max 💪, -1 🧠'));
  }

  return effectBadges;
}

export function buildOnBuyModifiers(params: {
  itemId: string;
  itemDef?: ItemDef;
  player?: PlayerState;
  rules?: GameRules;
  actionPreview: ActionPreview | null;
  isLottery: boolean;
  isCoffee: boolean;
  isCurio: boolean;
  isBulkGrocery: boolean;
  buyQuantity: number;
  isFastFoodCardOptionEnabled: boolean;
  eatMode: FastFoodEatMode;
  givesSocial: boolean;
  isSecondFastFood: boolean;
  t: TFunction;
}): OnBuyModifier[] {
  const {
    itemId, itemDef, player, rules, actionPreview, isLottery, isCoffee, isCurio,
    isBulkGrocery, buyQuantity, isFastFoodCardOptionEnabled, eatMode, givesSocial, isSecondFastFood, t,
  } = params;
  const say = scopedTranslate(t, 'itemBuy');

  const onBuyModifiers: OnBuyModifier[] = [];
  const add = (icon: string, label: string) => onBuyModifiers.push({ label, icon });
  const sayOnBuy = (value: number) => say('onBuy', `${formatDelta(value)} on buy`, { amount: formatDelta(value) });
  const hasPreviewStatMods = Boolean(
    actionPreview && actionPreview.modifications.some(m => m.stat !== 'money' && m.diff !== 0)
  );
  const suppressPositiveFastFood = isFastFoodCardOptionEnabled && eatMode === 'quick';

  if (!hasPreviewStatMods) {
    const buyHappiness = calcBuyHappiness(itemDef, rules, player);
    if (buyHappiness) {
      add('😊', sayOnBuy(buyHappiness));
    }

    if (isLottery && rules?.usePhysicalMentalConditions) {
      const mentalPerPack = itemDef?.mentalBonus ?? 1;
      const totalMental = rules?.advancedStores ? mentalPerPack * buyQuantity : mentalPerPack;
      add('🧠', sayOnBuy(totalMental));
    } else if (itemDef?.mentalBonus && rules?.usePhysicalMentalConditions && itemDef.category !== 'ticket' && !(suppressPositiveFastFood && itemDef.mentalBonus > 0)) {
      const hasExplicitMentalEffect = itemDef?.effects?.some(
        e => (e.trigger === 'on_purchase' || (e.trigger as string) === 'on_buy') && e.stat === 'mental'
      );
      if (!hasExplicitMentalEffect) {
        add('🧠', sayOnBuy(itemDef.mentalBonus));
      }
    }

    if (itemDef?.effects) {
      for (const eff of itemDef.effects) {
        if (eff.trigger === 'on_purchase' || (eff.trigger as string) === 'on_buy') {
          if (suppressPositiveFastFood && (eff.value ?? 0) > 0 && ['physical', 'mental', 'social', 'happiness'].includes(eff.stat)) {
            continue;
          }
          const amount = formatDelta(eff.value);
          if (eff.stat === 'physical_max') add('💪', say('maxStat', `${amount} Max 💪`, { amount, icon: '💪' }));
          else if (eff.stat === 'physical') add('💪', sayOnBuy(eff.value));
          else if (eff.stat === 'mental_max') add('🧠', say('maxStat', `${amount} Max 🧠`, { amount, icon: '🧠' }));
          else if (eff.stat === 'mental') add('🧠', sayOnBuy(eff.value));
          else if (eff.stat === 'happiness') add('😊', sayOnBuy(eff.value));
          else if (eff.stat === 'social') add('👥', sayOnBuy(eff.value));
          else if (eff.stat === 'mess') add('🧹', say('mess', `${amount} mess`, { amount }));
        }
      }
    }
  }

  if (itemDef?.category === 'clothes') {
    const weeks = itemDef.weeks ?? (itemId === 'business_suit' ? 12 : 8);
    add('👔', say('weeksOfWear', `+${weeks} Weeks of wear`, { weeks }));
    if (rules?.usePhysicalMentalConditions) {
      add('✨', say('lifestyle', '+1 Lifestyle prestige'));
    }
  } else if (isCoffee) {
    add('☕', say('coffee', 'Drinks immediately (Not food)'));
  } else if (itemDef?.category === 'food') {
    if (itemDef.subcategory === 'fast_food') {
      if (isFastFoodCardOptionEnabled) {
        add('🍔', say('countsAsMeal', 'Fast meal (+1 meal turn count)'));
        if (eatMode === 'quick') {
          add('🏃', say('grabAndGo', '0h Time (Food only; skips bonuses)'));
        } else {
          add('🍽️', say('sitDown', '-1 Hour (Relax & socialize bonuses)'));
        }
      } else if (givesSocial) {
        add('🍔', say('countsAsMeal', 'Fast meal (+1 meal turn count)'));
        if (isSecondFastFood) {
          add('⏳', say('secondMeal', '-1 Hour (2nd+ meal this turn)'));
        } else {
          add('⏳', say('firstMeal', '0h Time (1st meal free; 2nd+ costs 1h)'));
        }
      } else {
        add('🍔', say('fastMeal', 'Fast meal'));
      }
    } else if (itemDef.subcategory === 'canned') {
      add('🥫', say('canned', '+1 Pantry unit (Never spoils)'));
    } else {
      const foodUnits = isBulkGrocery ? buyQuantity : (itemDef?.units || 1);
      add('🥗', say('freshFood', `+${foodUnits} Fresh food (Preserves with Fridge)`, { units: foodUnits }));
    }
  } else if (itemDef?.category === 'ticket' && !isLottery) {
    if (rules?.usePhysicalMentalConditions) {
      add('🧠', say('ticket', '+1 (up to 4/turn)'));
    }
  } else if (isCurio) {
    if (rules?.usePhysicalMentalConditions && !player?.turnFlags?.curioNoveltyGranted) {
      add('🧠', say('curioNovelty', '+1 Mental novelty on buy'));
    }
  } else if (itemDef?.category === 'appliance' && rules?.usePhysicalMentalConditions) {
    add('✨', say('lifestyle', '+1 Lifestyle prestige'));
  }

  return onBuyModifiers;
}

export function getCardCategoryAndEmoji(params: {
  isBook: boolean;
  isWardrobe: boolean;
  isCoffee: boolean;
  isSpareParts: boolean;
  isCurio: boolean;
  itemDef?: ItemDef;
  t: TFunction;
}): { categoryLabel: string; fallbackEmoji: string } {
  const { isBook, isWardrobe, isCoffee, isSpareParts, isCurio, itemDef, t } = params;
  const category = itemDef?.category;
  const describe = (emoji: string, key: string, english: string, fallbackEmoji: string) => ({
    categoryLabel: `${emoji} ${t(`itemCategory.${key}`, { defaultValue: english })}`,
    fallbackEmoji,
  });

  if (isBook) return describe('📚', 'book', 'BOOK', category === 'book' ? '📚' : '🛋️');
  if (isWardrobe) return describe('👔', 'wardrobe', 'WARDROBE', '🛋️');
  if (category === 'clothes') return describe('👔', 'clothing', 'CLOTHING', '👔');
  if (isCoffee) return describe('☕', 'coffee', 'COFFEE', '☕');
  if (category === 'food') return describe('🥗', 'food', 'FOOD', itemDef?.subcategory === 'fast_food' ? '🍔' : '🥗');
  if (category === 'ticket') return describe('🎟️', 'ticket', 'TICKET', '🎟️');
  if (isSpareParts) return describe('⚙️', 'spareParts', 'SPARE PARTS', '⚙️');
  if (isCurio) return describe('🏺', 'curio', 'CURIO', '🏺');
  return describe('🛋️', 'appliance', 'APPLIANCE', '🛋️');
}
