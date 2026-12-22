/**
 * quotes.ts — What things cost right now.
 *
 * Every price that depends on the economy, the campaign's rates or the player's
 * situation is worked out here. The engine charges these amounts, and the UI, the
 * AI and the action list display them, so a price tag always matches the charge.
 * Actions never carry a price.
 */
import type { CampaignBundle, HousingDef, JobDef, StockDef } from './dataLoader';
import type { EconomySimulationState, GameRules, PawnedItem, PlayerState } from './gameState';
import type { PawnableItem } from './actions/types';
import { calcEconomyPrice, calcStockPrice } from './economyEngine';
import { calcMovingFee } from './statMath';

/** What a quote depends on. The engine's `ReducerContext` fits this as it is. */
export interface PriceContext {
  campaign?: CampaignBundle;
  rules?: GameRules;
  economicIndex: number;
}

/** A broken appliance fetches this share of what a working one would. */
const BROKEN_PAWN_SHARE = 0.25;
/** Sierra's fixed redeem rate, used when `preventPawnArbitrage` is off. */
const CLASSIC_REDEEM_RATE = 0.5;
const KNICK_KNACK_BASE_PRICE = 10;
const FALLBACK_BOOK_PRICE = 100;

function economyPrice(basePrice: number, ctx: PriceContext): number {
  return calcEconomyPrice(basePrice, ctx.economicIndex, false, ctx.campaign?.config?.economyRules);
}

function catalogPrice(itemId: string, fallback: number, ctx: PriceContext): number {
  return ctx.campaign?.items?.find(i => i.id === itemId)?.basePrice ?? fallback;
}

function payoutRate(ctx: PriceContext): number {
  return ctx.campaign?.config?.economyRules?.pawnPayoutRate ?? 0.4;
}

function marketRedeemPrice(itemId: string, originalPrice: number, ctx: PriceContext): number {
  const rate = ctx.campaign?.config?.economyRules?.pawnRedeemRate ?? CLASSIC_REDEEM_RATE;
  return Math.floor(economyPrice(catalogPrice(itemId, originalPrice, ctx), ctx) * rate);
}

// ── Jobs and education ──────────────────────────────────────────────────────

export function quoteWage(job: Pick<JobDef, 'baseWage'>, ctx: PriceContext): number {
  return economyPrice(job.baseWage, ctx);
}

export function quoteEducationCredit(ctx: PriceContext): number {
  return economyPrice(ctx.campaign?.education?.[0]?.baseTuitionFee ?? 50, ctx);
}

// ── Services ────────────────────────────────────────────────────────────────

export function isHospitalStaff(player: Pick<PlayerState, 'currentJobId'>, rules?: GameRules): boolean {
  return Boolean(rules?.hospitalEmployeeHealthcare && player.currentJobId?.startsWith('hospital_'));
}

export function quoteUrgentCare(player: Pick<PlayerState, 'currentJobId'>, ctx: PriceContext): number {
  return economyPrice(isHospitalStaff(player, ctx.rules) ? 40 : 80, ctx);
}

export function quoteTherapy(player: Pick<PlayerState, 'currentJobId'>, ctx: PriceContext): number {
  return economyPrice(isHospitalStaff(player, ctx.rules) ? 60 : 120, ctx);
}

export function quoteHospitalCafeteria(ctx: PriceContext): number {
  return economyPrice(40, ctx);
}

export function quoteCleaningService(ctx: PriceContext): number {
  const economyRules = ctx.campaign?.config?.economyRules;
  const basePrice = economyRules && 'cleaningServiceBasePrice' in economyRules ? economyRules.cleaningServiceBasePrice : 100;
  return economyPrice(basePrice, ctx);
}

// ── Housing ─────────────────────────────────────────────────────────────────

/** The rent office collects an outstanding debt before it takes regular rent. */
export function quoteRentPayment(player: Pick<PlayerState, 'rentDebt' | 'currentRentPrice'>): number {
  return player.rentDebt > 0 ? player.rentDebt : player.currentRentPrice;
}

export function quoteRentAdvance(player: Pick<PlayerState, 'currentRentPrice'>): number {
  return player.currentRentPrice;
}

/** Today's monthly rent for a new lease. */
export function quoteMarketRent(housing: Pick<HousingDef, 'baseRent'>, ctx: PriceContext): number {
  return economyPrice(housing.baseRent, ctx);
}

export interface ApartmentMoveQuote {
  rent: number;
  movingFee: number;
  total: number;
}

export function quoteApartmentMove(
  player: PlayerState,
  housing: Pick<HousingDef, 'baseRent'>,
  ctx: PriceContext
): ApartmentMoveQuote {
  const rent = quoteMarketRent(housing, ctx);
  const economyRules = ctx.campaign?.config?.economyRules;
  const movingFee = ctx.rules?.trackMess && economyRules
    ? calcMovingFee(player.mess || 0, player.inventory.appliances.length, economyRules)
    : 0;
  return { rent, movingFee, total: rent + movingFee };
}

// ── Stocks ──────────────────────────────────────────────────────────────────

export interface StockPriceContext extends PriceContext {
  turn: number;
  economySimulation?: EconomySimulationState;
}

export interface StockQuote {
  /** Price to buy one share. */
  price: number;
  sellFeePerShare: number;
  /** What selling one share pays after the fee. */
  netSellPrice: number;
}

export function quoteStock(
  stock: Pick<StockDef, 'id' | 'type' | 'basePrice'> & { sellFeePercent?: number },
  ctx: StockPriceContext
): StockQuote {
  let price = stock.basePrice;
  if (stock.type === 'fluctuating') {
    const seed = ctx.turn * 997 + stock.id.charCodeAt(0) * 31;
    price = calcStockPrice(stock.basePrice, ctx.economicIndex, seed, ctx.economySimulation, stock.id, ctx.campaign?.config?.economyRules);
  }
  const sellFeePerShare = Math.floor(price * ((stock.sellFeePercent || 0) / 100));
  return { price, sellFeePerShare, netSellPrice: Math.max(0, price - sellFeePerShare) };
}

// ── Pawn shop ───────────────────────────────────────────────────────────────

/** Books are kept as bare ids, so the shop values them from the catalog. */
export function bookAsPawnable(bookId: string, campaign?: CampaignBundle): PawnableItem {
  return {
    id: bookId,
    purchasePrice: campaign?.items?.find(i => i.id === bookId)?.basePrice || FALLBACK_BOOK_PRICE,
    purchaseSource: 'z_mart',
    isBook: true,
  };
}

/** Everything the player could put on the pawn counter. */
export function listPawnableItems(player: Pick<PlayerState, 'inventory'>, campaign?: CampaignBundle): PawnableItem[] {
  return [
    ...(player.inventory.appliances ?? []),
    ...(player.inventory.books ?? []).map(id => bookAsPawnable(id, campaign)),
  ];
}

/** Cash paid for an item handed over the counter. */
export function quotePawnValue(item: Pick<PawnableItem, 'id' | 'purchasePrice' | 'isBroken'>, ctx: PriceContext): number {
  const value = Math.floor(economyPrice(catalogPrice(item.id, item.purchasePrice, ctx), ctx) * payoutRate(ctx));
  return item.isBroken ? Math.floor(value * BROKEN_PAWN_SHARE) : value;
}

/** The terms written on the pawn ticket when an item is handed over. */
export function quotePawnTicket(
  item: Pick<PawnableItem, 'id' | 'purchasePrice'>,
  ctx: PriceContext
): Pick<PawnedItem, 'originalPrice' | 'redeemCost'> {
  if (ctx.rules?.preventPawnArbitrage) {
    return {
      originalPrice: catalogPrice(item.id, item.purchasePrice, ctx),
      redeemCost: marketRedeemPrice(item.id, item.purchasePrice, ctx),
    };
  }
  return { originalPrice: item.purchasePrice, redeemCost: Math.floor(item.purchasePrice * CLASSIC_REDEEM_RATE) };
}

/** Cost for the player to get their own pawned item back. */
export function quoteRedeem(pawned: Pick<PawnedItem, 'itemId' | 'originalPrice' | 'redeemCost'>, ctx: PriceContext): number {
  return ctx.rules?.preventPawnArbitrage
    ? marketRedeemPrice(pawned.itemId, pawned.originalPrice, ctx)
    : pawned.redeemCost;
}

/** Cost to buy an item another customer never came back for. */
export function quoteForfeitedItem(pawned: Pick<PawnedItem, 'itemId' | 'originalPrice'>, ctx: PriceContext): number {
  return ctx.rules?.preventPawnArbitrage
    ? marketRedeemPrice(pawned.itemId, pawned.originalPrice, ctx)
    : Math.floor(pawned.originalPrice * CLASSIC_REDEEM_RATE);
}

/** Cost of an item from the weekly display or the junk bins. */
export function quotePawnDisplayItem(item: { basePrice?: number }, ctx: PriceContext): number {
  return economyPrice(item.basePrice || 0, ctx);
}

/** Cash paid for each curio or knick-knack. */
export function quoteKnickKnack(ctx: PriceContext): number {
  return Math.max(1, Math.floor(economyPrice(KNICK_KNACK_BASE_PRICE, ctx) * payoutRate(ctx)));
}
