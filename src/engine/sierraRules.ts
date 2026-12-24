/**
 * sierraRules.ts — Behaviour of the 1990 scripts that the Advanced editions change.
 *
 * Everything here runs only with the `exactSierraRules` rule, which the two
 * replica campaigns and QoL Improved have. QoL Improved also has `fixSierraBugs`.
 * Script numbers refer to `original_resources/`; the comparison behind each rule
 * is in `docs/authentic_rules_review.md`.
 */
import type { CampaignBundle } from './dataLoader';
import type { EconomySimulationState, GameEvent, GameState, PlayerState } from './gameState';
import type { GameRules } from './rules';
import type { Random } from '../utils/rng';
import { calcEconomyPrice, determineNewspaperMover } from './economyEngine';
import { calcNetWorth } from './statMath';
import { applyHappinessChange } from './statEffects';
import { resolveDecision, type ReplayContext } from './replayTypes';

type Clothes = 'casual' | 'dress' | 'business';

/** Sierra's `Random(min, max)`: a whole number, both ends included. */
function randomBetween(rng: Random, min: number, max: number): number {
  return min + Math.floor(rng.next() * (max - min + 1));
}

// ── Turn start (script 111) ─────────────────────────────────────────────────

/** The doctor charges $30-$200, at most $50 to a patient with less than $500, and never more than their cash. */
export function rollSierraDoctorBill(money: number, rng: Random, replay?: ReplayContext): number {
  const cap = Math.min(money < 500 ? 50 : 200, money);
  return resolveDecision(replay, 'doctor_cost', () => (cap > 30 ? randomBetween(rng, 30, cap) : cap));
}

export interface SierraTheft {
  appliances: PlayerState['inventory']['appliances'];
  books: string[];
  /** One entry for each kind of item taken. */
  stolenIds: string[];
}

/** Once Willy is in, he takes three of four kinds of item, with every copy of each. */
export function rollSierraTheft(
  player: PlayerState,
  immuneItemIds: readonly string[],
  rng: Random,
  replay?: ReplayContext
): SierraTheft {
  const books = player.inventory.books ?? [];
  const kinds = [...new Set([...player.inventory.appliances.map(a => a.id), ...books])];
  const stolenIds = kinds.filter(id =>
    !immuneItemIds.includes(id) &&
    resolveDecision(replay, `apartment_robbery_item_${id}`, () => rng.next() < 0.75)
  );
  return {
    appliances: player.inventory.appliances.filter(a => !stolenIds.includes(a.id)),
    books: books.filter(id => !stolenIds.includes(id)),
    stolenIds
  };
}

/**
 * Weeks of food that keep. The script looks for a refrigerator in the player's
 * records, and one in pawn stays there until somebody else buys it. With
 * `fixSierraBugs` only what is at home counts.
 */
export function sierraFoodStorage(player: PlayerState, state: GameState): number {
  const isInPawn = (id: string) =>
    player.inventory.pawnedItems.some(p => p.itemId === id) ||
    (state.pawnShopItemsForSale ?? []).some(p => p.itemId === id && p.ownerId === player.id);
  const isOnRecord = (id: string) =>
    player.inventory.appliances.some(a => a.id === id) || (!state.rules.fixSierraBugs && isInPawn(id));
  if (!isOnRecord('refrigerator')) return 0;
  return isOnRecord('freezer') ? 12 : 6;
}

/** Only Astro Chicken keeps: other fast food is thrown out, and one chicken is eaten each week. */
export function keepSierraFastFood(items: PlayerState['inventory']['fastFoodItems']): PlayerState['inventory']['fastFoodItems'] {
  return items.filter(i => i.itemId === 'astro_chicken').slice(1);
}

/** One purchase is good for this many weeks. Going out uses up every ticket of its kind. */
export const SIERRA_TICKET_WEEKS = 4;

export function expireSierraTickets(tickets: PlayerState['inventory']['tickets']): PlayerState['inventory']['tickets'] {
  return {
    baseball: Math.max(0, tickets.baseball - 1),
    theatre: Math.max(0, tickets.theatre - 1),
    concert: Math.max(0, tickets.concert - 1)
  };
}

/** At most one repair a week, and only for a player with more than $500. Each kind of appliance is rolled once. */
export function processSierraBreakage(
  player: PlayerState,
  campaign: CampaignBundle,
  rules: GameRules,
  rng: Random,
  replay?: ReplayContext
): PlayerState {
  if (player.money <= 500) return player;
  for (const id of new Set(player.inventory.appliances.map(a => a.id))) {
    const copies = player.inventory.appliances.filter(a => a.id === id);
    const isSecondHand = copies.some(a => a.purchaseSource !== 'socket_city');
    const breaks = resolveDecision(replay, `appliance_break_${player.id}_${id}`, () => rng.next() < (isSecondHand ? 1 / 36 : 1 / 51));
    if (!breaks) continue;

    const price = copies[copies.length - 1].purchasePrice;
    const repairCost = resolveDecision(replay, `appliance_repair_${player.id}_${id}`, () =>
      randomBetween(rng, Math.floor(price / 20), Math.floor(price / 4))
    );
    const repaired = applyHappinessChange(player, -1, 'appliance_breakage', rules, campaign.config.statRules);
    return {
      ...repaired,
      money: Math.max(0, repaired.money - repairCost),
      turnEvents: [...repaired.turnEvents, {
        key: 'events.applianceBroke',
        params: { appliance: campaign.items.find(i => i.id === id)?.name ?? id, repairCost },
        modifications: [{ stat: 'money', diff: -repairCost }, { stat: 'happiness', diff: -1 }]
      }]
    };
  }
  return player;
}

/**
 * The bank keeps a schedule: one payment falls due every fourth week, and paying
 * early counts towards later ones. Missing the due week raises the risk for new
 * loans at once, but the warning and the unhappiness wait for the next due week.
 */
export function processSierraLoanWeek(
  player: PlayerState,
  finishedWeek: number,
  paidLastWeek: boolean,
  rules: GameRules,
  campaign: CampaignBundle
): PlayerState {
  if (player.loanDebt <= 0) return player;
  let p = { ...player };
  if (finishedWeek % 4 === 0) {
    p.loanPaymentCredits = (p.loanPaymentCredits ?? 0) - 1;
    if (!paidLastWeek) p.timesDefaulted = (p.timesDefaulted || 0) + 1;
  }
  const startingWeek = finishedWeek + 1;
  p.loanPaymentDeadline = Math.ceil(startingWeek / 4) * 4;
  if (startingWeek % 4 !== 0) return p;

  const credits = p.loanPaymentCredits ?? 0;
  if (credits === 0) {
    p.turnFlags.loanPayableWarning = true;
    p.turnEvents = [...p.turnEvents, { key: 'events.loan.due' }];
  } else if (credits < 0) {
    p = applyHappinessChange(p, -1, 'loan_default', rules, campaign.config.statRules);
    p.turnFlags.loanDefaultWarning = true;
    p.turnEvents = [...p.turnEvents, { key: 'events.loan.overdue', modifications: [{ stat: 'happiness', diff: -1 }] }];
  }
  return p;
}

/** What the script counts as belongings: each item in pawn is taken off a second time. */
function sierraDurableValue(player: PlayerState, campaign: CampaignBundle): number {
  const lastPrice = new Map(player.inventory.appliances.map(a => [a.id, a.purchasePrice]));
  const owned = player.inventory.appliances.reduce((sum, a) => sum + lastPrice.get(a.id)!, 0);
  const books = (player.inventory.books ?? []).reduce((sum, id) => sum + (campaign.items.find(i => i.id === id)?.basePrice ?? 0), 0);
  const pawned = player.inventory.pawnedItems.reduce((sum, i) => sum + i.originalPrice, 0);
  return owned + books - pawned;
}

/** The town helps on the second week a player starts with no clothes, no cash and few belongings. */
export function processSierraDonation(
  player: PlayerState,
  economicIndex: number,
  campaign: CampaignBundle,
  rng: Random,
  replay?: ReplayContext
): PlayerState {
  const { casualClothesWeeks, dressClothesWeeks, businessClothesWeeks } = player.inventory;
  if (casualClothesWeeks > 0 || dressClothesWeeks > 0 || businessClothesWeeks > 0) return player;

  const charity = campaign.config.eventRules.charity;
  const wealth = charity.wealthMetric === 'netWorth' ? calcNetWorth(player) : sierraDurableValue(player, campaign);
  if (player.money > charity.maxCash || wealth > charity.maxWealth) return player;

  if (player.nakedTurns + 1 < 2) return { ...player, nakedTurns: player.nakedTurns + 1 };

  const job = campaign.jobs.find(j => j.id === player.currentJobId);
  const uniform: Clothes = job?.requirements.uniform ?? player.lastUniform ?? 'casual';
  const clothes = campaign.items.find(i => i.category === 'clothes' && i.subcategory === uniform);
  const shop = campaign.buildings.find(b => b.id === 'qt_clothing');
  const basePrice = shop?.inventory?.find(i => i.itemId === clothes?.id)?.priceOverride ?? clothes?.basePrice ?? 0;
  const extra = resolveDecision(replay, 'donation_extra_cash', () => randomBetween(rng, 1, 100));
  const amount = calcEconomyPrice(basePrice, economicIndex) + extra;
  return {
    ...player,
    money: player.money + amount,
    nakedTurns: 0,
    turnEvents: [...player.turnEvents, {
      key: 'events.donation',
      params: { amount },
      modifications: [{ stat: 'money', diff: amount }]
    }]
  };
}

// ── Weekend (script 232) ────────────────────────────────────────────────────

/** In script order: the first one that comes up fills the weekend. */
const WEEKEND_ITEM_IDS = [
  'refrigerator', 'freezer', 'stove', 'color_tv', 'vcr', 'stereo', 'microwave', 'hot_tub',
  'computer', 'bw_tv', 'encyclopedia', 'dictionary', 'atlas'
];
const RANDOM_WEEKEND_COUNT = 44;
/** Counted from the first random weekend: up to here they are cheap, then medium, then expensive. */
const LAST_CHEAP_WEEKEND = 27;
const LAST_MEDIUM_WEEKEND = 35;
/** The good deeds at the end of the list also lift the player's spirits. */
const FIRST_GOOD_DEED = 41;

export interface SierraWeekend {
  weekendEvent: GameEvent;
  priceType: 'cheap' | 'medium' | 'expensive';
  happinessBonus: number | undefined;
}

/** What a player without tickets does. No weekend, of any player, comes up twice in a row. */
export function pickSierraWeekend(
  player: PlayerState,
  week: number,
  lastWeekendKey: string | undefined,
  campaign: CampaignBundle | undefined,
  rng: Random
): SierraWeekend {
  const owned = new Set([...player.inventory.appliances.map(a => a.id), ...(player.inventory.books ?? [])]);
  const itemId = WEEKEND_ITEM_IDS.find(id => owned.has(id) && randomBetween(rng, 0, 4 * owned.size) === 0);
  const itemKey = `events.weekend.durable_${itemId}`;
  if (itemId && itemKey !== lastWeekendKey) {
    return { weekendEvent: { key: itemKey }, priceType: 'cheap', happinessBonus: undefined };
  }

  let index: number;
  do {
    index = randomBetween(rng, 0, RANDOM_WEEKEND_COUNT - 1);
  } while (`events.weekend.random_${index}` === lastWeekendKey);

  const expensiveFrom = campaign?.config.eventRules.expensiveWeekendStartWeek ?? 0;
  const priceType = index <= LAST_CHEAP_WEEKEND ? 'cheap'
    : index <= LAST_MEDIUM_WEEKEND || week < expensiveFrom ? 'medium'
      : 'expensive';
  return {
    weekendEvent: { key: `events.weekend.random_${index}` },
    priceType,
    happinessBonus: index >= FIRST_GOOD_DEED ? randomBetween(rng, 2, 4) : undefined
  };
}

// ── Newspaper (scripts 107 and 215) ─────────────────────────────────────────

const FIRST_FILLER_HEADLINE = 25;
const LAST_FILLER_HEADLINE = 62;

/** A strong market move makes the news three times out of four, a mild one once in three. Otherwise it is filler. */
export function pickSierraHeadline(sim: EconomySimulationState, rng: Random, replay?: ReplayContext): GameEvent {
  const mover = determineNewspaperMover(sim);
  const isReported = mover !== null && resolveDecision(replay, 'newspaper_mover_reported', () =>
    rng.next() < (mover.magnitude >= 3 ? 3 / 4 : 1 / 3)
  );
  if (mover && isReported) return { key: mover.moverKey };
  const index = resolveDecision(replay, 'newspaper_headline_global', () => randomBetween(rng, FIRST_FILLER_HEADLINE, LAST_FILLER_HEADLINE));
  return { key: `newspaper.sierra.${index}` };
}

// ── Rent (scripts 201 and 001) ──────────────────────────────────────────────

/** A payment lasts until the next rent week. After an extension, that is less than four weeks away. */
export function extendSierraRent(paidUntilWeek: number, turn: number): number {
  return Math.max(paidUntilWeek, turn) + 4 - (turn % 4);
}

// ── Work (script 108) ───────────────────────────────────────────────────────

export interface SierraPaycheck {
  netWage: number;
  garnished: number;
  rentDebt: number;
}

/**
 * The landlord takes the whole debt when half a full shift's pay is more than it,
 * otherwise that half and a $2 fee. Sierra works from a full shift even when the
 * player ran out of time part way through.
 */
export function garnishSierraWage(fullShiftPay: number, rentDebt: number): SierraPaycheck {
  const half = Math.floor(fullShiftPay / 2);
  if (half > rentDebt) return { netWage: fullShiftPay - rentDebt, garnished: rentDebt, rentDebt: 0 };
  return { netWage: Math.max(0, half - 2), garnished: fullShiftPay - Math.max(0, half - 2), rentDebt: rentDebt - half };
}
