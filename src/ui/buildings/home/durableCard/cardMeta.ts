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

  if (isWardrobe) {
    return { isOwned: true, ownedCount: 1, ownershipDetailText: `Wearing: ${player?.inventory.selectedClothes || 'none'}` };
  }
  if (itemDef?.category === 'book' || durable?.isBook) {
    const isOwned = Boolean(player?.inventory.books.includes(itemId));
    return {
      isOwned,
      ownedCount: isOwned ? 1 : 0,
      ownershipDetailText: isOwned ? `✓ ${t('storeFront.owned', { defaultValue: 'Owned' })}` : t('storeFront.notOwned', { defaultValue: 'Not Owned' }),
    };
  }
  if (itemDef?.category === 'appliance' || (!itemDef && !durable?.isBook && DEFAULT_APPLIANCE_SPACE[itemId] && !isSpareParts && !isCurio && !isWardrobe)) {
    const ownedList = player?.inventory.appliances.filter(a => a.id === itemId) || [];
    const ownedCount = ownedList.length;
    const isOwned = ownedCount > 0;
    const brokenCount = ownedList.filter(a => a.isBroken).length;
    return {
      isOwned,
      ownedCount,
      ownershipDetailText: isOwned
        ? (brokenCount > 0 ? `Owned: ${ownedCount} (${brokenCount} broken)` : `Owned: ${ownedCount}`)
        : t('storeFront.notOwned', { defaultValue: 'Not Owned' }),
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
      ownershipDetailText: isOwned ? `✓ Owned (${weeks} wks left)` : t('storeFront.notOwned', { defaultValue: 'Not Owned' }),
    };
  }
  if (isCoffee) {
    const cups = player?.turnFlags?.coffeeCupsThisTurn ?? Math.floor((player?.turnFlags?.caffeineIntake || 0) / 5);
    const buf = calcCaffeineBuffer(player, rules);
    return {
      isOwned: false,
      ownedCount: cups,
      ownershipDetailText: cups > 0 ? `☕ Cups this week: ${cups} (Buffer +${buf}/10)` : '☕ Consumed immediately',
    };
  }
  if (itemDef?.category === 'food') {
    if (itemDef.subcategory === 'fast_food') {
      const ownedCount = player?.inventory.fastFoodItems.filter(f => f.itemId === itemId).length || 0;
      return {
        isOwned: ownedCount > 0,
        ownedCount,
        ownershipDetailText: ownedCount > 0 ? `In Inventory: ${ownedCount}` : 'None Owned',
      };
    }
    if (itemDef.subcategory === 'canned') {
      const ownedCount = player?.inventory.cannedFoodUnits || 0;
      return {
        isOwned: ownedCount > 0,
        ownedCount,
        ownershipDetailText: `In Pantry: ${ownedCount} units`,
      };
    }
    const ownedCount = player?.inventory.freshFoodUnits || 0;
    return {
      isOwned: ownedCount > 0,
      ownedCount,
      ownershipDetailText: `In Storage: ${ownedCount} units`,
    };
  }
  if (isSpareParts) {
    const ownedCount = player?.inventory.spareParts || 0;
    return {
      isOwned: durable?.isOwned !== false && ownedCount > 0,
      ownedCount,
      ownershipDetailText: `Owned: ${ownedCount} box(es)`,
    };
  }
  if (isCurio) {
    return {
      isOwned: durable?.isOwned !== false && totalCurios > 0,
      ownedCount: totalCurios,
      ownershipDetailText: `Owned: ${totalCurios} curio(s)`,
    };
  }
  if (itemDef?.category === 'ticket') {
    const ownedCount = itemId === 'lottery_ticket'
      ? (player?.inventory.lotteryTickets || 0)
      : ((player?.inventory.tickets as any)?.[itemId] || 0);
    return {
      isOwned: ownedCount > 0,
      ownedCount,
      ownershipDetailText: `Owned: ${ownedCount} ticket(s)`,
    };
  }
  const isOwned = durable ? durable.isOwned !== false : false;
  return {
    isOwned,
    ownedCount: isOwned ? 1 : 0,
    ownershipDetailText: isOwned ? `✓ ${t('storeFront.owned', { defaultValue: 'Owned' })}` : t('storeFront.notOwned', { defaultValue: 'Not Owned' }),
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
}): EffectBadge[] {
  const {
    itemId, itemDef, player, campaign, rules, isBook, isCoffee, isSpareParts,
    isCurio, isOwned, isBroken, hasAllBooks, totalCurios, isVcrWithoutTv,
  } = params;

  const effectBadges: EffectBadge[] = [];
  const buyHappiness = calcBuyHappiness(itemDef, rules);

  if (itemId === 'refrigerator') {
    effectBadges.push({ label: '🧊 Preserves up to 6 Fresh Food/turn' });
  } else if (itemId === 'freezer') {
    if (rules?.enableCookingSystem) {
      effectBadges.push({ label: '🧊 Stores 6 Food Standalone (12 with Refrigerator)' });
      effectBadges.push({ label: '⏳ Standalone Thaw: +0.5h w/ Micro, +1h Stove, 3h Cold' });
    } else {
      effectBadges.push({ label: '🧊 Stores up to 12 Food (Needs Refrigerator)' });
    }
    if (buyHappiness) {
      effectBadges.push({ label: `🎁 One-time: ${formatDelta(buyHappiness)} 😊 on buy`, isOneTime: true });
    }
  } else if (itemId === 'stove') {
    if (rules?.enableCookingSystem) {
      effectBadges.push({ label: '🍳 Cook Fresh: +1.5 💪, +2 🧠 (2.5h, +2 Mess)' });
      effectBadges.push({ label: '⚡ With Microwave: 1.5h prep, +1 Mess' });
    } else if (!rules?.usePhysicalMentalConditions) {
      effectBadges.push({ label: '🍳 +1 😊/turn' });
    } else if (!itemDef?.effects || itemDef.effects.length === 0) {
      effectBadges.push({ label: '+1 💪 On Relax' });
    }
  } else if (itemId === 'microwave') {
    if (rules?.enableCookingSystem) {
      effectBadges.push({ label: '⚡ Microwave Fresh: +0.5 💪, +1 🧠 (1h, 0 💪 cost)' });
      effectBadges.push({ label: '⏱️ Cuts Stove & Canned Prep Time & -1 Mess' });
      effectBadges.push({ label: '🧊 Speeds Freezer Thaw (1.5h Micro, 2h Stove)' });
    } else if (!rules?.usePhysicalMentalConditions) {
      effectBadges.push({ label: '⚡ +1 😊/turn' });
    } else if (!itemDef?.effects || itemDef.effects.length === 0) {
      effectBadges.push({ label: '+1 💪 On Relax' });
      effectBadges.push({ label: '+1 👥 On Socialize' });
    }
  } else if (itemId === 'dishwasher') {
    effectBadges.push({ label: '🍽️ Zero Mess from Cooking & Canned Meals' });
    effectBadges.push({ label: '🎉 -33% Party Mess When Hosting Guests' });
  } else if (itemId === 'robot_vacuum') {
    effectBadges.push({ label: '🤖 Auto-Cleans up to 4 Mess/turn (0h, 0 💪)' });
    effectBadges.push({ label: '⚠️ Needs Mess ≤ 20 & ≥ 5 Free Space' });
    if (isOwned && !isBroken && player) {
      const vacStatus = getRobotVacuumStatus(player, campaign, rules);
      if (vacStatus.isBlocked) {
        const blockReasons = [
          vacStatus.isMessBlocked ? 'Mess > 20' : null,
          vacStatus.isSpaceBlocked ? '< 5 Free Space' : null,
        ].filter(Boolean).join(' & ');
        effectBadges.push({ label: `🚨 Currently Blocked (${blockReasons})` });
      }
    }
  } else if (itemId === 'computer') {
    effectBadges.push({ label: '🎓 Bonus Study Credit (-1 Lesson)' });
    effectBadges.push({ label: '💻 Freelance Income ($10–$150/turn chance)' });
    if (buyHappiness) {
      effectBadges.push({ label: `🎁 One-time: ${formatDelta(buyHappiness)} 😊 on buy`, isOneTime: true });
    }
  } else if (itemId === 'hot_tub') {
    effectBadges.push({ label: '🛁 Prevents relaxation collapse' });
    if (buyHappiness) {
      effectBadges.push({ label: `🎁 One-time: ${formatDelta(buyHappiness)} 😊 on buy`, isOneTime: true });
    }
  }

  if (isBook && (itemId === 'dictionary' || itemId === 'encyclopedia' || itemId === 'atlas')) {
    effectBadges.push({
      label: hasAllBooks
        ? '📚 3-Book Synergy: -1 Lesson (Active)'
        : '📚 3-Book Synergy: -1 Lesson (Needs All 3)'
    });
  }

  if (itemDef?.effects && !((rules?.enableCookingSystem || !rules?.usePhysicalMentalConditions) && (itemId === 'stove' || itemId === 'microwave'))) {
    for (const eff of itemDef.effects) {
      if (eff.trigger === 'on_relax') {
        if (eff.stat === 'physical') effectBadges.push({ label: `${formatDelta(eff.value)} 💪 On Relax` });
        else if (eff.stat === 'mental') effectBadges.push({ label: `${formatDelta(eff.value)} 🧠 On Relax` });
        else if (eff.stat === 'mess') {
          effectBadges.push({
            label: React.createElement(
              'span',
              { style: { display: 'inline-flex', alignItems: 'center', gap: '3px' } },
              `${formatDelta(eff.value)} `,
              React.createElement(MessIcon),
              ' On Relax'
            )
          });
        }
      } else if (eff.trigger === 'on_socialize') {
        if (eff.stat === 'social') effectBadges.push({ label: `${formatDelta(eff.value)} 👥 On Socialize` });
      } else if (eff.trigger === 'continuous' && eff.stat === 'mental_max') {
        effectBadges.push({ label: `${formatDelta(eff.value)} Max 🧠 (Continuous)` });
      } else if (eff.trigger === 'turn_start') {
        effectBadges.push({ label: `${formatDelta(eff.value)} ${eff.stat === 'physical' ? '💪' : '🧠'} Every Turn` });
      }
    }
  }

  if (
    buyHappiness &&
    itemId !== 'freezer' &&
    itemId !== 'stove' &&
    itemId !== 'microwave' &&
    itemId !== 'computer' &&
    itemId !== 'hot_tub' &&
    !effectBadges.some(b => b.isOneTime)
  ) {
    effectBadges.push({ label: `🎁 One-time: ${formatDelta(buyHappiness)} 😊 on buy`, isOneTime: true });
  }

  if (isCoffee) {
    const itemCaffeine = itemDef?.caffeineUnits ?? 5;
    effectBadges.push({ label: `☕ +${itemCaffeine} Mistake Buffer per cup (max +10)` });

    const intake = player?.turnFlags?.caffeineIntake ?? 0;
    const cups = player?.turnFlags?.coffeeCupsThisTurn ?? Math.floor(intake / 5);
    if (intake === 0) {
      effectBadges.push({ label: '🎁 1st Cup: +1 💪, +2 🧠 Comfort Boost', isOneTime: true });
    } else {
      effectBadges.push({ label: '☕ 1st-cup boost already claimed this week' });
    }

    if (rules?.enableCaffeineSystem) {
      const curBuf = calcCaffeineBuffer(player, rules);
      const newIntake = intake + itemCaffeine;
      const newCups = cups + 1;
      const newBuf = Math.min(10, newIntake);
      const alreadyHigh = hasHighCoffeeIntake(player, rules);

      if (rules?.helpfulUI) {
        if (curBuf >= 10) {
          effectBadges.push({ label: '🛡️ Mistake Buffer already at max (+10)' });
        } else {
          effectBadges.push({ label: `🛡️ Mistake Buffer: +${curBuf} → +${newBuf}` });
        }

        if (alreadyHigh) {
          effectBadges.push({ label: '🔥 Weekend Sprint already unlocked (-1 💪, -2 🧠)' });
        } else if (newCups >= 2 || newIntake >= 10) {
          effectBadges.push({ label: '🔥 Unlocks Weekend Sprint (-1 💪, -2 🧠)' });
        } else {
          effectBadges.push({ label: '🔥 Drink 2 cups this week to unlock Weekend Sprint' });
        }
      }
    }
  }

  if (isSpareParts) {
    effectBadges.push({ label: '+20% to +30% DIY Repair' });
  }
  if (isCurio) {
    if (rules?.usePhysicalMentalConditions) {
      const curioLifestyle = calcCurioScaledLifestyle(totalCurios || 1, campaign);
      const maxCurioLifestyle = calcCurioScaledLifestyle(LIFESTYLE_CURIO_MAX_COUNT, campaign);
      effectBadges.push({ label: `🏺 Lifestyle Synergy (+${curioLifestyle})` });
      effectBadges.push({ label: `📈 Diminishing up to ${LIFESTYLE_CURIO_MAX_COUNT} Curios (Max +${maxCurioLifestyle})` });
      effectBadges.push({ label: '+1 🧠 Turn Novelty (First Curio)' });
      effectBadges.push({ label: '🎲 Weekend Appraisal (Decor/Mental/Cash)' });
    } else {
      effectBadges.push({ label: '+1 😊 Happiness' });
      effectBadges.push({ label: '🏺 Curio Collection' });
    }
  }

  if (itemId === 'vcr' && isVcrWithoutTv && rules?.usePhysicalMentalConditions) {
    effectBadges.push({ label: '⚠️ Requires TV (Inactive)' });
  }

  if (itemDef?.category === 'food' && itemDef.subcategory === 'canned') {
    effectBadges.push({ label: '🥫 On Eat: -1 Max 💪, -1 🧠' });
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
}): OnBuyModifier[] {
  const {
    itemId, itemDef, player, rules, actionPreview, isLottery, isCoffee, isCurio,
    isBulkGrocery, buyQuantity, isFastFoodCardOptionEnabled, eatMode, givesSocial, isSecondFastFood,
  } = params;

  const onBuyModifiers: OnBuyModifier[] = [];
  const hasPreviewStatMods = Boolean(
    actionPreview && actionPreview.modifications.some(m => m.stat !== 'money' && m.diff !== 0)
  );
  const suppressPositiveFastFood = isFastFoodCardOptionEnabled && eatMode === 'quick';

  if (!hasPreviewStatMods) {
    const buyHappiness = calcBuyHappiness(itemDef, rules, player);
    if (buyHappiness) {
      onBuyModifiers.push({ label: `${formatDelta(buyHappiness)} on buy`, icon: '😊' });
    }

    if (isLottery && rules?.usePhysicalMentalConditions) {
      const mentalPerPack = itemDef?.mentalBonus ?? 1;
      const totalMental = rules?.advancedStores ? mentalPerPack * buyQuantity : mentalPerPack;
      onBuyModifiers.push({ label: `${formatDelta(totalMental)} on buy`, icon: '🧠' });
    } else if (itemDef?.mentalBonus && rules?.usePhysicalMentalConditions && itemDef.category !== 'ticket' && !(suppressPositiveFastFood && itemDef.mentalBonus > 0)) {
      const hasExplicitMentalEffect = itemDef?.effects?.some(
        e => (e.trigger === 'on_purchase' || (e.trigger as string) === 'on_buy') && e.stat === 'mental'
      );
      if (!hasExplicitMentalEffect) {
        onBuyModifiers.push({ label: `${formatDelta(itemDef.mentalBonus)} on buy`, icon: '🧠' });
      }
    }

    if (itemDef?.effects) {
      for (const eff of itemDef.effects) {
        if (eff.trigger === 'on_purchase' || (eff.trigger as string) === 'on_buy') {
          if (suppressPositiveFastFood && (eff.value ?? 0) > 0 && ['physical', 'mental', 'social', 'happiness'].includes(eff.stat)) {
            continue;
          }
          if (eff.stat === 'physical_max') onBuyModifiers.push({ label: `${formatDelta(eff.value)} Max 💪`, icon: '💪' });
          else if (eff.stat === 'physical') onBuyModifiers.push({ label: `${formatDelta(eff.value)} on buy`, icon: '💪' });
          else if (eff.stat === 'mental_max') onBuyModifiers.push({ label: `${formatDelta(eff.value)} Max 🧠`, icon: '🧠' });
          else if (eff.stat === 'mental') onBuyModifiers.push({ label: `${formatDelta(eff.value)} on buy`, icon: '🧠' });
          else if (eff.stat === 'happiness') onBuyModifiers.push({ label: `${formatDelta(eff.value)} on buy`, icon: '😊' });
          else if (eff.stat === 'social') onBuyModifiers.push({ label: `${formatDelta(eff.value)} on buy`, icon: '👥' });
          else if (eff.stat === 'mess') onBuyModifiers.push({ label: `${formatDelta(eff.value)} mess`, icon: '🧹' });
        }
      }
    }
  }

  if (itemDef?.category === 'clothes') {
    const weeks = itemDef.weeks ?? (itemId === 'business_suit' ? 12 : 8);
    onBuyModifiers.push({ label: `+${weeks} Weeks of wear`, icon: '👔' });
    if (rules?.usePhysicalMentalConditions) {
      onBuyModifiers.push({ label: '+1 Lifestyle prestige', icon: '✨' });
    }
  } else if (isCoffee) {
    onBuyModifiers.push({ label: 'Drinks immediately (Not food)', icon: '☕' });
  } else if (itemDef?.category === 'food') {
    if (itemDef.subcategory === 'fast_food') {
      if (isFastFoodCardOptionEnabled) {
        onBuyModifiers.push({ label: 'Fast meal (+1 meal turn count)', icon: '🍔' });
        if (eatMode === 'quick') {
          onBuyModifiers.push({ label: '0h Time (Food only; skips bonuses)', icon: '🏃' });
        } else {
          onBuyModifiers.push({ label: '-1 Hour (Relax & socialize bonuses)', icon: '🍽️' });
        }
      } else if (givesSocial) {
        onBuyModifiers.push({ label: 'Fast meal (+1 meal turn count)', icon: '🍔' });
        if (isSecondFastFood) {
          onBuyModifiers.push({ label: '-1 Hour (2nd+ meal this turn)', icon: '⏳' });
        } else {
          onBuyModifiers.push({ label: '0h Time (1st meal free; 2nd+ costs 1h)', icon: '⏳' });
        }
      } else {
        onBuyModifiers.push({ label: 'Fast meal', icon: '🍔' });
      }
    } else if (itemDef.subcategory === 'canned') {
      onBuyModifiers.push({ label: '+1 Pantry unit (Never spoils)', icon: '🥫' });
    } else {
      const foodUnits = isBulkGrocery ? buyQuantity : (itemDef?.units || 1);
      onBuyModifiers.push({ label: `+${foodUnits} Fresh food (Preserves with Fridge)`, icon: '🥗' });
    }
  } else if (itemDef?.category === 'ticket' && !isLottery) {
    if (rules?.usePhysicalMentalConditions) {
      onBuyModifiers.push({ label: '+1 (up to 4/turn)', icon: '🧠' });
    }
  } else if (isCurio) {
    if (rules?.usePhysicalMentalConditions && !player?.turnFlags?.curioNoveltyGranted) {
      onBuyModifiers.push({ label: '+1 Mental novelty on buy', icon: '🧠' });
    }
  } else if (itemDef?.category === 'appliance' && rules?.usePhysicalMentalConditions) {
    onBuyModifiers.push({ label: '+1 Lifestyle prestige', icon: '✨' });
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
}): { categoryLabel: string; fallbackEmoji: string } {
  const { isBook, isWardrobe, isCoffee, isSpareParts, isCurio, itemDef } = params;

  const categoryLabel = isBook
    ? '📚 BOOK'
    : (isWardrobe
        ? '👔 WARDROBE'
        : (itemDef?.category === 'clothes'
            ? '👔 CLOTHING'
            : (isCoffee
                ? '☕ COFFEE'
                : (itemDef?.category === 'food'
                    ? '🥗 FOOD'
                    : (itemDef?.category === 'ticket'
                        ? '🎟️ TICKET'
                        : (isSpareParts
                            ? '⚙️ SPARE PARTS'
                            : (isCurio ? '🏺 CURIO' : '🛋️ APPLIANCE')))))));

  const fallbackEmoji = isCoffee
    ? '☕'
    : (itemDef?.category === 'food'
        ? (itemDef.subcategory === 'fast_food' ? '🍔' : '🥗')
        : (itemDef?.category === 'clothes'
            ? '👔'
            : (itemDef?.category === 'book'
                ? '📚'
                : (itemDef?.category === 'ticket'
                    ? '🎟️'
                    : (isSpareParts ? '⚙️' : (isCurio ? '🏺' : '🛋️'))))));

  return { categoryLabel, fallbackEmoji };
}
