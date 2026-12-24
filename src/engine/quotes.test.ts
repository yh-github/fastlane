/**
 * Every price shown to the player comes from a quote, so each quote must be
 * exactly what the engine charges or pays.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { gameReducer, type GameAction, type ReducerContext } from './gameReducer';
import { loadCampaign, type CampaignBundle } from './dataLoader';
import { createInitialGameState, type PlayerState } from './gameState';
import { Random } from '../utils/rng';
import { getPawnShopWeeklyStock, getPawnStockSlotKey, getShopSeed, isBrokenStock } from './shopStock';
import {
  listPawnableItems, quoteApartmentMove, quoteCleaningService, quoteEducationCredit, quoteForfeitedItem, quoteHospitalCafeteria,
  quoteKnickKnack, quotePawnDisplayItem, quotePawnValue, quoteRedeem, quoteRentAdvance, quoteRentPayment, quoteStock,
  quoteTherapy, quoteUrgentCare, quoteWage
} from './quotes';

const CAMPAIGNS = ['1990_classic_floppy', '1990_classic_cdrom', 'qol_improved', 'advanced', 'advanced_2000', 'scrubs'];
const ECONOMIES = [-30, 0, 37, 90];
const goals = { wealth: 50, happiness: 50, education: 50, career: 50 };

function setUp(campaign: CampaignBundle, economicIndex: number): { player: PlayerState; context: ReducerContext } {
  const state = createInitialGameState(campaign, [{ name: 'P', isAi: false, goals }], campaign.housing[0].homeNodeId, {}, 7);
  state.phase = 'playing';
  state.economicIndex = economicIndex;
  state.turn = 5;
  const player = state.players[0];
  player.money = 20000;
  player.hoursRemaining = 60;
  const context = { campaign, rules: state.rules, turn: state.turn, economicIndex, rng: new Random(3), state };
  return { player, context };
}

function play(player: PlayerState, action: GameAction, context: ReducerContext) {
  context.state.players = [player];
  const result = gameReducer(player, action, context);
  return { player: result.updatedPlayer, gained: result.updatedPlayer.money - player.money, cost: player.money - result.updatedPlayer.money, result };
}

const logKey = (log: any) => (Array.isArray(log) ? log[0] : log)?.key;

describe.each(CAMPAIGNS)('quotes match charges in %s', campaignId => {
  let campaign: CampaignBundle;
  beforeEach(async () => { campaign = await loadCampaign(campaignId); });

  it.each(ECONOMIES)('rent, moves and tuition at economy %i', economicIndex => {
    const { player, context } = setUp(campaign, economicIndex);
    expect(play(player, { type: 'rent_transaction' }, context).cost).toBe(quoteRentPayment(player));
    expect(play(player, { type: 'pay_rent_advance' }, context).cost).toBe(quoteRentAdvance(player));

    const debtor = { ...player, rentDebt: 777 };
    expect(quoteRentPayment(debtor)).toBe(777);
    expect(play(debtor, { type: 'rent_transaction' }, context).cost).toBe(777);

    for (const housing of campaign.housing.filter(h => h.id !== player.currentHousingId)) {
      const quote = quoteApartmentMove(player, housing, context);
      const move = play(player, { type: 'move_apartment', housingId: housing.id }, context);
      expect(move.cost).toBe(quote.total);
      expect(move.player.currentRentPrice).toBe(quote.rent);
    }
    expect(play(player, { type: 'buy_education_credit' }, context).cost).toBe(quoteEducationCredit(context));
  });

  it.each(ECONOMIES)('stocks at economy %i', economicIndex => {
    const { player, context } = setUp(campaign, economicIndex);
    expect(campaign.stocks.length).toBeGreaterThan(0);
    for (const stock of campaign.stocks) {
      const quote = quoteStock(stock, { ...context, economySimulation: context.state.economySimulation });
      const bought = play(player, { type: 'buy_stock', stockId: stock.id, quantity: 3 }, context);
      expect(bought.cost).toBe(3 * quote.price);
      expect(play(bought.player, { type: 'sell_stock', stockId: stock.id, quantity: 2 }, context).gained).toBe(2 * quote.netSellPrice);
    }
  });

  it.each(ECONOMIES)('pawning, redeeming and forfeited goods at economy %i', economicIndex => {
    const { player, context } = setUp(campaign, economicIndex);
    // The space limit is not what is being tested
    context.rules = { ...context.rules, spaceCapping: false };
    const appliances = campaign.items.filter(i => i.category === 'appliance').slice(0, 3);
    player.inventory.appliances = appliances.map((item, i) => ({
      id: item.id, purchasePrice: 333, purchaseSource: 'socket_city' as const, condition: 'new' as const, ...(i === 0 ? { isBroken: true } : {})
    }));
    player.inventory.books = campaign.items.filter(i => i.category === 'book').slice(0, 1).map(i => i.id);

    for (const item of listPawnableItems(player, campaign)) {
      const pawned = play(player, { type: 'pawn_item', item }, context);
      expect(pawned.gained).toBe(quotePawnValue(item, context));
      const ticket = pawned.player.inventory.pawnedItems[0];
      expect(play(pawned.player, { type: 'redeem_item', item: ticket }, context).cost).toBe(quoteRedeem(ticket, context));

      context.state.pawnShopItemsForSale = [ticket];
      const buyer = { ...player, inventory: { ...player.inventory, appliances: [], books: [] } };
      expect(play(buyer, { type: 'buy_pawn_item', item: ticket }, context).cost).toBe(quoteForfeitedItem(ticket, context));
      context.state.pawnShopItemsForSale = [];
    }

    // Copies bought at different prices: each one is worth its own quote, and the others stay home
    const [, { id }] = appliances;
    player.inventory.appliances = [400, 900].map(purchasePrice => (
      { id, purchasePrice, purchaseSource: 'socket_city' as const, condition: 'new' as const }
    ));
    for (const [i, copy] of player.inventory.appliances.entries()) {
      const pawned = play(player, { type: 'pawn_item', item: copy }, context);
      expect(pawned.gained).toBe(quotePawnValue(copy, context));
      expect(pawned.player.inventory.appliances).toEqual([player.inventory.appliances[1 - i]]);
      expect(pawned.player.inventory.pawnedItems).toHaveLength(1);
      // Redeeming brings the pair back together
      const [ticket] = pawned.player.inventory.pawnedItems;
      expect(play(pawned.player, { type: 'redeem_item', item: ticket }, context).player.inventory.appliances).toHaveLength(2);
      // The shop takes one of a kind at a time
      const second = play(pawned.player, { type: 'pawn_item', item: pawned.player.inventory.appliances[0] }, context);
      expect(logKey(second.result.actionLog)).toBe('action.error.pawnShopHasDuplicate');
      expect(second.player.inventory.appliances).toHaveLength(1);
    }

    player.inventory.uninspectedKnickKnacks = 4;
    expect(play(player, { type: 'pawn_knick_knacks', count: 3 }, context).gained).toBe(3 * quoteKnickKnack(context));
  });
});

describe('quotes for advanced services', () => {
  it.each(ECONOMIES)('hospital and cleaning at economy %i', async economicIndex => {
    const campaign = await loadCampaign('advanced_2000');
    const { player, context } = setUp(campaign, economicIndex);
    const patient = { ...player, physicalCondition: 5, mentalCondition: 10, mess: 20 };
    const nurse = { ...patient, currentJobId: 'hospital_nurse' };
    context.rules = { ...context.rules, hospitalEmployeeHealthcare: true };

    for (const visitor of [patient, nurse]) {
      expect(play(visitor, { type: 'hospital_urgent_care' }, context).cost).toBe(quoteUrgentCare(visitor, context));
      expect(play(visitor, { type: 'hospital_therapy' }, context).cost).toBe(quoteTherapy(visitor, context));
    }
    expect(quoteUrgentCare(nurse, context)).toBeLessThan(quoteUrgentCare(patient, context));
    expect(play(nurse, { type: 'hospital_cafeteria' }, context).cost).toBe(quoteHospitalCafeteria(context));
    expect(play(patient, { type: 'call_cleaning_service' }, context).cost).toBe(quoteCleaningService(context));
  });

  it('hires at the quoted wage, also for jobs that always hire', async () => {
    const campaign = await loadCampaign('1990_classic_floppy');
    const { player, context } = setUp(campaign, 60);
    const job = { ...campaign.jobs[0], tags: ['always_hiring'], requirements: { experience: 0, dependability: 0, degrees: [], uniform: 'casual' as const } };
    context.campaign = { ...campaign, jobs: [job] };
    const hired = play(player, { type: 'apply', jobId: job.id }, context).player;
    expect(hired.currentJobId).toBe(job.id);
    expect(hired.currentWage).toBe(quoteWage(job, context));
    expect(hired.currentWage).toBeGreaterThan(job.baseWage);
  });
});

describe('the engine decides the terms', () => {
  let campaign: CampaignBundle;
  beforeEach(async () => { campaign = await loadCampaign('advanced_2000'); });

  it('ignores prices and item details sent along with an action', () => {
    const { player, context } = setUp(campaign, 0);
    player.inventory.appliances = [{ id: 'microwave', purchasePrice: 200, purchaseSource: 'z_mart', isBroken: true }];
    const forged = { type: 'pawn_item', item: { id: 'microwave', purchasePrice: 99999, isBroken: false }, value: 99999 } as GameAction;
    const pawned = play(player, forged, context);
    expect(pawned.gained).toBe(quotePawnValue(player.inventory.appliances[0], context));
    expect(pawned.player.inventory.pawnedItems[0].isBroken).toBe(true);
  });

  it('keeps the weekend card of a pawned appliance while a working copy is left', () => {
    const { player, context } = setUp(campaign, 0);
    context.rules = { ...context.rules, alternativeWeekends: true };
    const working = { id: 'microwave', purchasePrice: 200, purchaseSource: 'z_mart' as const };
    const broken = { ...working, isBroken: true };
    player.weekendDecks = {
      cheap: { drawPile: ['durable_microwave'], discardPile: [] },
      medium: { drawPile: [], discardPile: [] },
      expensive: { drawPile: [], discardPile: [] }
    };
    const cardsAfterPawning = (appliances: PlayerState['inventory']['appliances'], item: typeof working) => {
      player.inventory.appliances = appliances;
      return play(player, { type: 'pawn_item', item }, context).player.weekendDecks!.cheap.drawPile;
    };
    expect(cardsAfterPawning([working, working], working)).toEqual(['durable_microwave']);
    expect(cardsAfterPawning([working, broken], broken)).toEqual(['durable_microwave']);
    expect(cardsAfterPawning([working, broken], working)).toEqual([]);
    expect(cardsAfterPawning([working], working)).toEqual([]);
  });

  it('refuses items the pawn shop does not hold', () => {
    const { player, context } = setUp(campaign, 0);
    const redeem = play(player, { type: 'redeem_item', item: { itemId: 'computer' } }, context);
    expect(logKey(redeem.result.actionLog)).toBe('action.error.noItemToRedeem');
    const buy = play(player, { type: 'buy_pawn_item', item: { itemId: 'computer' } }, context);
    expect(logKey(buy.result.actionLog)).toBe('action.error.itemSoldOut');
    const slot = play(player, { type: 'buy_pawn_item', item: { itemId: 'computer' }, slotKey: 'computer_Broken Computer_0' }, context);
    expect(logKey(slot.result.actionLog)).toBe('action.error.itemSoldOut');
    for (const attempt of [redeem, buy, slot]) {
      expect(attempt.gained).toBe(0);
      expect(attempt.player.inventory.appliances).toEqual(player.inventory.appliances);
    }
  });

  it('sells a displayed broken appliance once, without touching a forfeited one of the same kind', () => {
    const { player, context } = setUp(campaign, 0);
    let displayed;
    for (context.turn = 1; context.turn < 60 && !displayed; context.turn++) {
      displayed = getPawnShopWeeklyStock(campaign, context.turn, player.id, getShopSeed(context.state)).find(isBrokenStock);
      if (displayed) break;
    }
    if (!displayed) throw new Error('No broken appliance on display in 60 weeks');
    const slotKey = getPawnStockSlotKey(displayed, 0);
    context.state.pawnShopItemsForSale = [{ itemId: displayed.id, originalPrice: 300, redeemCost: 150, weekPawned: 1, ownerId: 'other' }];

    const action: GameAction = { type: 'buy_pawn_item', item: { itemId: displayed.id }, slotKey };
    const bought = play(player, action, context);
    expect(bought.cost).toBe(quotePawnDisplayItem(displayed, context));
    expect(bought.player.inventory.appliances.at(-1)).toMatchObject({ id: displayed.id, isBroken: true });
    expect(bought.result.updatedPawnShopItemsForSale).toBeUndefined();
    expect(logKey(play(bought.player, action, context).result.actionLog)).toBe('action.error.itemSoldOut');
  });
});
