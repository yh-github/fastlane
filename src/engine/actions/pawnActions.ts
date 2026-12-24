import type { GameEvent, PlayerState, PawnedItem } from '../gameState';
import type { ReducerContext, ActionHandlerResult, PawnableItem, PawnableRef, PawnedRef } from './types';
import type { ItemDef } from '../dataLoader';
import { getCampaignShopItemIds } from '../dataLoader';
import { calcUsedSpace, calcHousingSpaceCap } from '../statMath';
import { applyHappinessChange, applyMentalChange } from '../statEffects';
import { addApplianceCardToDeck, removeApplianceCardFromDeck } from '../weekendEngine';
import {
  bookAsPawnable, quoteForfeitedItem, quoteKnickKnack, quotePawnDisplayItem, quotePawnTicket, quotePawnValue, quoteRedeem
} from '../quotes';
import { getPawnShopWeeklyStock, getPawnStockSlotKey, getShopSeed, isBrokenStock } from '../shopStock';
import { spendHours } from '../timeManager';
import { CURIO_CATALOG, RARE_TRINKET_CATALOG, ensurePlayerCurios } from '../curioCatalog';
import { resolveDecision, type ReplayContext } from '../replayTypes';

const BOOK_SET = ['dictionary', 'encyclopedia', 'atlas'];

function ownsBookSet(player: PlayerState): boolean {
  return BOOK_SET.every(id => player.inventory.books?.includes(id));
}

function getItemName(itemId: string, context: ReducerContext): string {
  return context.campaign.items?.find(i => i.id === itemId)?.name
    || itemId.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/** The refusal to log when an item will not fit in the player's home, or null when it fits. */
function checkHomeSpace(player: PlayerState, itemSpace: number, itemName: string, context: ReducerContext): GameEvent | null {
  if (!context.rules.spaceCapping) return null;
  if (calcUsedSpace(player, context.campaign, true) + itemSpace <= calcHousingSpaceCap(player, context.campaign)) return null;
  const home = context.campaign.housing.find(h => h.id === player.currentHousingId);
  return { key: 'action.error.notEnoughSpace', params: { home: home?.name || 'your home', item: itemName } };
}

/** Put an item bought or redeemed at the pawn shop into the player's possession. */
function receiveItem(
  player: PlayerState,
  item: { itemId: string; originalPrice: number; isBroken?: boolean },
  source: { purchaseSource: NonNullable<PawnedItem['purchaseSource']>; condition: 'new' | 'used' },
  context: ReducerContext
): PlayerState {
  const isBook = context.campaign.items?.find(i => i.id === item.itemId)?.category === 'book';
  if (isBook) {
    const hadBookSet = ownsBookSet(player);
    if (!player.inventory.books?.includes(item.itemId)) {
      player.inventory.books = [...(player.inventory.books || []), item.itemId];
    }
    if (!hadBookSet && ownsBookSet(player)) {
      player.turnFlags = { ...player.turnFlags, bookSetCompletedThisTurn: true };
    }
    return player;
  }

  player.inventory.appliances.push({
    id: item.itemId,
    purchasePrice: item.originalPrice,
    ...source,
    ...(item.isBroken ? { isBroken: true } : {})
  });
  if (!item.isBroken && context.rules.alternativeWeekends && player.weekendDecks) {
    return addApplianceCardToDeck(player, item.itemId);
  }
  return player;
}

/** The player's own copy of the item an action names. */
function findOwnedItem(player: PlayerState, ref: PawnableRef, context: ReducerContext): PawnableItem | undefined {
  if (player.inventory.books?.includes(ref.id)) return bookAsPawnable(ref.id, context.campaign);
  const copies = player.inventory.appliances.filter(a => a.id === ref.id);
  const sameCondition = copies.filter(a => Boolean(a.isBroken) === Boolean(ref.isBroken));
  return sameCondition.find(a => a.purchasePrice === ref.purchasePrice) ?? sameCondition[0] ?? copies[0];
}

/** Take one item out of the player's possession. Any other copies of it stay. */
function removeOwnedItem(player: PlayerState, item: PawnableItem, context: ReducerContext): PlayerState {
  if ('isBook' in item && item.isBook) {
    player.inventory.books = player.inventory.books.filter(b => b !== item.id);
    return player;
  }
  const soldIndex = player.inventory.appliances.findIndex(a => a === item);
  player.inventory.appliances = player.inventory.appliances.filter((_, idx) => idx !== soldIndex);
  const hasWorkingCopy = player.inventory.appliances.some(a => a.id === item.id && !a.isBroken);
  if (context.rules.alternativeWeekends && player.weekendDecks && !hasWorkingCopy) {
    return removeApplianceCardFromDeck(player, item.id);
  }
  return player;
}

export function handlePawnItemAction(
  player: PlayerState,
  action: { type: 'pawn_item'; item: PawnableRef },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  const itemId = action.item.id;

  // Validate global pawn shop constraints
  const allPawned = context.state.players.flatMap(p => p.inventory.pawnedItems || []);
  const forSale = context.state.pawnShopItemsForSale || [];
  const maxPawnCapacity = context.rules.spaceCapping ? 1_000_000 : 6;

  if (allPawned.length + forSale.length >= maxPawnCapacity) {
    return { nextPlayer, actionLog: { key: 'action.error.pawnShopFull' } };
  }
  // Script 212 refuses a second one from the same player only
  const isDuplicate = (p: PawnedItem) => p.itemId === itemId && (!context.rules.exactSierraRules || p.ownerId === player.id);
  if ([...allPawned, ...forSale].some(isDuplicate)) {
    return { nextPlayer, actionLog: { key: 'action.error.pawnShopHasDuplicate' } };
  }

  const item = findOwnedItem(nextPlayer, action.item, context);
  if (!item) {
    return { nextPlayer, actionLog: { key: 'action.error.itemNotOwned' } };
  }
  const value = quotePawnValue(item, context);

  nextPlayer = removeOwnedItem(nextPlayer, item, context);

  nextPlayer.inventory.pawnedItems = [...(nextPlayer.inventory.pawnedItems || []), {
    itemId,
    ...quotePawnTicket(item, context),
    weekPawned: context.turn,
    ownerId: nextPlayer.id,
    purchaseSource: item.purchaseSource || 'socket_city',
    condition: item.condition || (item.purchaseSource === 'socket_city' ? 'new' : 'used'),
    ...(item.isBroken ? { isBroken: true } : {})
  }];
  nextPlayer.money += value;
  nextPlayer = applyHappinessChange(nextPlayer, -1, 'pawn_item', context.rules, context.campaign.config.statRules);
  if (itemId === 'refrigerator' && nextPlayer.inventory.freshFoodUnits > 0) {
    if (context.rules.exactSierraRules) nextPlayer.inventory.freshFoodUnits = 0;
    nextPlayer = applyHappinessChange(nextPlayer, -1, 'pawn_item', context.rules, context.campaign.config.statRules);
  }

  return { nextPlayer, actionLog: { key: 'action.pawn.pawned', params: { itemName: getItemName(itemId, context), value } } };
}

export function handleRedeemItemAction(
  player: PlayerState,
  action: { type: 'redeem_item'; item: PawnedRef },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  const { itemId } = action.item;

  const pawned = nextPlayer.inventory.pawnedItems?.find(p => p.itemId === itemId);
  if (!pawned) {
    return { nextPlayer, actionLog: { key: 'action.error.noItemToRedeem' } };
  }
  const cost = quoteRedeem(pawned, context);
  if (nextPlayer.money < cost) {
    return { nextPlayer, actionLog: { key: 'action.error.notEnoughMoneyBuyBack' } };
  }
  const itemName = getItemName(itemId, context);
  const itemSpace = context.campaign.items?.find(i => i.id === itemId)?.space ?? 0;
  const noSpace = checkHomeSpace(nextPlayer, itemSpace, itemName, context);
  if (noSpace) return { nextPlayer, actionLog: noSpace };

  nextPlayer.money -= cost;
  nextPlayer.inventory.pawnedItems = nextPlayer.inventory.pawnedItems.filter(p => p.itemId !== itemId);

  // Copies of one appliance share a condition: any new copy makes them all count as new.
  const copies = nextPlayer.inventory.appliances.filter(a => a.id === itemId);
  const isNew = pawned.condition === 'new' || copies.some(a => a.condition === 'new');
  if (isNew) copies.forEach(a => { a.condition = 'new'; });
  nextPlayer = receiveItem(nextPlayer, pawned, {
    purchaseSource: pawned.purchaseSource || 'socket_city',
    condition: isNew ? 'new' : 'used'
  }, context);

  return { nextPlayer, actionLog: { key: 'action.pawn.redeemed', params: { itemName, cost } } };
}

interface PawnShopOffer {
  item: { itemId: string; originalPrice: number; isBroken?: boolean };
  cost: number;
}

/** Look up what is really on sale, either in the weekly display or among forfeited items. */
function findPawnShopOffer(
  player: PlayerState,
  action: { item: PawnedRef; slotKey?: string },
  context: ReducerContext
): PawnShopOffer | null {
  if (action.slotKey === undefined) {
    const forfeited = (context.state.pawnShopItemsForSale || []).find(i => i.itemId === action.item.itemId);
    return forfeited ? { item: forfeited, cost: quoteForfeitedItem(forfeited, context) } : null;
  }
  if (player.turnFlags?.purchasedPawnStockKeys?.includes(action.slotKey)) return null;
  const stock = getPawnShopWeeklyStock(context.campaign, context.turn, player.id, getShopSeed(context.state));
  const displayed = stock.find((item, idx) => isBrokenStock(item) && getPawnStockSlotKey(item, idx) === action.slotKey);
  return displayed
    ? {
        item: { itemId: displayed.id, originalPrice: displayed.basePrice || 100, isBroken: true },
        cost: quotePawnDisplayItem(displayed, context)
      }
    : null;
}

export function handleBuyPawnItemAction(
  player: PlayerState,
  action: { type: 'buy_pawn_item'; item: PawnedRef; slotKey?: string },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);

  const offer = findPawnShopOffer(nextPlayer, action, context);
  if (!offer) {
    return { nextPlayer, actionLog: { key: 'action.error.itemSoldOut' } };
  }
  const { item, cost } = offer;
  if (nextPlayer.money < cost) {
    return { nextPlayer, actionLog: { key: 'action.error.notEnoughMoneyBuyPawn' } };
  }
  const itemName = getItemName(item.itemId, context);
  const itemSpace = context.campaign.items?.find(i => i.id === item.itemId)?.space ?? 0;
  const noSpace = checkHomeSpace(nextPlayer, itemSpace, itemName, context);
  if (noSpace) return { nextPlayer, actionLog: noSpace };

  nextPlayer.money -= cost;
  let updatedPawnShopItemsForSale: PawnedItem[] | undefined;
  if (action.slotKey === undefined) {
    updatedPawnShopItemsForSale = (context.state.pawnShopItemsForSale || []).filter(i => i.itemId !== item.itemId);
  } else {
    nextPlayer.turnFlags = {
      ...nextPlayer.turnFlags,
      purchasedPawnStockKeys: [...(nextPlayer.turnFlags?.purchasedPawnStockKeys || []), action.slotKey]
    };
  }

  const ownsNewCopy = nextPlayer.inventory.appliances.some(a => a.id === item.itemId && a.condition === 'new');
  nextPlayer = receiveItem(nextPlayer, item, {
    purchaseSource: 'pawnshop',
    condition: ownsNewCopy ? 'new' : 'used'
  }, context);

  return { nextPlayer, actionLog: { key: 'action.pawn.bought', params: { itemName, cost } }, updatedPawnShopItemsForSale };
}

export function handlePawnKnickKnacksAction(
  player: PlayerState,
  action: { type: 'pawn_knick_knacks'; count?: number; curioId?: string },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  const valuePerItem = quoteKnickKnack(context);
  const curios = ensurePlayerCurios(nextPlayer, context.state?.turn);
  const uninspected = nextPlayer.inventory.uninspectedKnickKnacks || 0;
  const currentCount = curios.length + uninspected;
  if (currentCount <= 0) {
    actionLog = { key: 'action.error.noKnickKnacksToPawn' };
    return { nextPlayer, actionLog };
  }

  if (action.curioId) {
    const idx = curios.findIndex(c => c.id === action.curioId);
    if (idx !== -1) {
      const [sold] = curios.splice(idx, 1);
      nextPlayer.inventory.curios = curios;
      nextPlayer.inventory.knickKnacks = curios.length;
      nextPlayer.money += valuePerItem;
      actionLog = {
        key: 'action.pawn.pawnedKnickKnacks',
        params: { count: 1, totalValue: valuePerItem, name: sold.name }
      };
      return { nextPlayer, actionLog };
    }
  }

  const requestedCount = action.count ?? 1;
  if (requestedCount <= 0) {
    actionLog = { key: 'action.error.noKnickKnacksToPawn' };
    return { nextPlayer, actionLog };
  }
  const sellCount = Math.min(currentCount, requestedCount);
  const totalValue = sellCount * valuePerItem;

  let remaining = sellCount;
  const fromCurios = Math.min(curios.length, remaining);
  if (fromCurios > 0) {
    curios.splice(0, fromCurios);
    nextPlayer.inventory.curios = curios;
    nextPlayer.inventory.knickKnacks = curios.length;
    remaining -= fromCurios;
  }
  if (remaining > 0) {
    nextPlayer.inventory.uninspectedKnickKnacks = Math.max(0, (nextPlayer.inventory.uninspectedKnickKnacks || 0) - remaining);
  }
  nextPlayer.money += totalValue;

  actionLog = {
    key: 'action.pawn.pawnedKnickKnacks',
    params: { count: sellCount, totalValue }
  };

  return { nextPlayer, actionLog };
}

function getRummageItemKey(item: ItemDef): string {
  const isBroken = Boolean(item.tags?.includes('broken') || (item as any).isBroken);
  if (isBroken) return `broken:${item.id}`;
  if (item.id === 'spare_parts') return 'spare_parts';
  if (item.tags?.includes('rare_trinket')) return `trinket:${item.id}`;
  if (item.id === 'knick_knack') return `curio:${item.tags?.[0] || item.name}`;
  return `${item.id}:${item.name}`;
}

function buildBrokenAppliancePool(campaign: ReducerContext['campaign'], player: PlayerState): ItemDef[] {
  const excluded = new Set(['computer', 'hot_tub', 'refrigerator', 'freezer']);
  const shopItemIds = getCampaignShopItemIds(campaign);
  const candidates = (campaign?.items || []).filter(
    i => i.category === 'appliance' && (i.basePrice || 0) <= 500 && !excluded.has(i.id) && (!shopItemIds || shopItemIds.has(i.id))
  );
  const nonDuplicate = candidates.filter(
    item => !player.inventory.appliances.some(a => a.id === item.id && a.isBroken)
  );
  return nonDuplicate.map(app => ({
    id: app.id,
    name: `Broken ${app.name}`,
    category: 'appliance',
    subcategory: app.subcategory,
    basePrice: Math.max(10, Math.floor((app.basePrice || 100) * 0.3)),
    space: app.space || 3,
    happinessBonus: 0,
    tags: ['broken', 'used']
  }));
}

export function handleRummagePawnShopAction(
  player: PlayerState,
  _action: { type: 'rummage_pawn_shop' },
  context: ReducerContext,
  replayContext?: ReplayContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  if (context.rules && !context.rules.pawnRummageBins) {
    actionLog = { key: 'action.error.actionUnavailable' };
    return { nextPlayer, actionLog };
  }

  if (nextPlayer.hoursRemaining < 1) {
    actionLog = { key: 'action.error.notEnoughTime' };
    return { nextPlayer, actionLog };
  }

  nextPlayer = spendHours(nextPlayer, 1);

  const rng = context.rng;
  const previousItemKey = nextPlayer.pendingPawnRummage?.[0]
    ? getRummageItemKey(nextPlayer.pendingPawnRummage[0])
    : null;
  const brokenAppliances = buildBrokenAppliancePool(context.campaign, nextPlayer);

  const selectedItem = resolveDecision(replayContext, `pawn_rummage_item_${nextPlayer.id}`, () => {
    const nextRand = () => (rng ? rng.next() : Math.random());

    const rollCandidate = (): ItemDef => {
      const roll = nextRand();
      if (roll < 0.20) {
        const trinketIdx = Math.floor(nextRand() * RARE_TRINKET_CATALOG.length);
        const trinket = RARE_TRINKET_CATALOG[trinketIdx] || RARE_TRINKET_CATALOG[0];
        return {
          id: trinket.id,
          name: trinket.name,
          category: 'junk',
          subcategory: 'rare_trinket',
          basePrice: trinket.basePrice,
          space: 0,
          happinessBonus: 1,
          tags: [trinket.id, 'rare_trinket', 'junk'],
          description: trinket.description
        };
      }
      if (roll < 0.35) {
        return {
          id: 'spare_parts',
          name: 'Spare Parts Box',
          category: 'junk',
          basePrice: 15,
          space: 2,
          happinessBonus: 0,
          tags: ['spare_parts', 'repair_material'],
          description: 'Useful mechanical and electrical components for repairing broken appliances.'
        };
      }
      if (roll < 0.60 && brokenAppliances.length > 0) {
        const appIdx = Math.floor(nextRand() * brokenAppliances.length);
        return brokenAppliances[appIdx];
      }
      const curioIdx = Math.floor(nextRand() * CURIO_CATALOG.length);
      const curio = CURIO_CATALOG[curioIdx] || CURIO_CATALOG[0];
      return {
        id: 'knick_knack',
        name: curio.name,
        category: 'junk',
        subcategory: 'curio',
        basePrice: 10,
        space: 2,
        happinessBonus: 1,
        tags: [curio.id, 'curio']
      };
    };

    let candidate = rollCandidate();
    for (let attempt = 0; attempt < 6 && previousItemKey && getRummageItemKey(candidate) === previousItemKey; attempt++) {
      candidate = rollCandidate();
    }
    if (previousItemKey && getRummageItemKey(candidate) === previousItemKey) {
      // Deterministic fallback to a curio different from previousItemKey
      const fallbackCurio = CURIO_CATALOG.find(c => `curio:${c.id}` !== previousItemKey) || CURIO_CATALOG[0];
      candidate = {
        id: 'knick_knack',
        name: fallbackCurio.name,
        category: 'junk',
        subcategory: 'curio',
        basePrice: 10,
        space: 2,
        happinessBonus: 1,
        tags: [fallbackCurio.id, 'curio']
      };
    }
    return candidate;
  });

  nextPlayer.pendingPawnRummage = [selectedItem];
  actionLog = { key: 'action.pawn.rummaged' };

  return { nextPlayer, actionLog };
}

export function handleBuyRummageItemAction(
  player: PlayerState,
  action: { type: 'buy_rummage_item' | 'buy_pawn_rummage_item'; itemIndex?: number },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  const rummagedItems = nextPlayer.pendingPawnRummage;
  const targetIndex = action.itemIndex ?? 0;
  if (!rummagedItems || !rummagedItems[targetIndex]) {
    actionLog = { key: 'action.error.noRummageItem' };
    return { nextPlayer, actionLog };
  }

  const item = rummagedItems[targetIndex];
  const price = quotePawnDisplayItem(item, context);

  if (nextPlayer.money < price) {
    actionLog = { key: 'action.error.notEnoughMoney' };
    return { nextPlayer, actionLog };
  }

  const isTrinket = !!item.tags?.includes('rare_trinket');
  const isSpareParts = item.id === 'spare_parts';
  const itemSpace = isTrinket ? 0 : item.space ?? (isSpareParts ? 2 : item.category === 'junk' ? 2 : 3);

  if (!isTrinket && itemSpace > 0) {
    const noSpace = checkHomeSpace(nextPlayer, itemSpace, item.name, context);
    if (noSpace) return { nextPlayer, actionLog: noSpace };
  }

  nextPlayer.money -= price;

  if (isTrinket) {
    // Rare trinket: NOT added to inventory!
    // Gives on_buy +1 Mental (or +1 happiness in classic)
    if (context.rules?.usePhysicalMentalConditions) {
      nextPlayer = applyMentalChange(nextPlayer, 1, context.campaign.config.statRules);
    } else {
      nextPlayer = applyHappinessChange(nextPlayer, 1, 'shopping_bonus', context.rules, context.campaign.config.statRules);
    }
    actionLog = {
      key: 'action.pawn.boughtTrinket',
      params: { itemName: item.name, cost: price }
    };
  } else {
    const isBroken = item.tags?.includes('broken') || (item as any).isBroken;
    if (isBroken) {
      nextPlayer.inventory.appliances.push({
        id: item.id,
        purchasePrice: item.basePrice || 100,
        purchaseSource: 'pawnshop',
        condition: 'used',
        isBroken: true
      });
    } else if (item.id === 'spare_parts') {
      nextPlayer.inventory.spareParts = (nextPlayer.inventory.spareParts || 0) + 1;
    } else if (item.id === 'knick_knack' || item.category === 'junk') {
      nextPlayer.inventory.uninspectedKnickKnacks = (nextPlayer.inventory.uninspectedKnickKnacks || 0) + 1;
      if (!nextPlayer.turnFlags?.curioNoveltyGranted) {
        nextPlayer.turnFlags.curioNoveltyGranted = true;
        if (context.rules?.usePhysicalMentalConditions) {
          nextPlayer = applyMentalChange(nextPlayer, 1, context.campaign.config.statRules);
        }
      }
    }

    actionLog = {
      key: 'action.pawn.boughtRummageItem',
      params: { itemName: item.name, cost: price }
    };
  }

  // Exactly 1 item per rummage: clear pending rummage!
  nextPlayer.pendingPawnRummage = null;

  return { nextPlayer, actionLog };
}

export function handleCloseRummageAction(
  player: PlayerState,
  _action: { type: 'close_rummage' | 'pass_pawn_rummage' },
  _context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  nextPlayer.pendingPawnRummage = null;
  return { nextPlayer, actionLog: { key: 'action.pawn.closedRummage' } };
}
