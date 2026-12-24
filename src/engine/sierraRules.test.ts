import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadCampaign, type CampaignBundle } from './dataLoader';
import { createInitialGameState, type GameState, type OwnedAppliance, type PlayerState } from './gameState';
import { gameReducer, type GameAction } from './gameReducer';
import { processTurnStart } from './turnProcessor';
import { calcCareerProgress, calcEducationProgress, calcLoanAssessment } from './statMath';
import { calcLiquidAssets, createDefaultEconomySimulationState } from './economyEngine';
import {
  garnishSierraWage, keepSierraFastFood, pickSierraHeadline, pickSierraWeekend, processSierraBreakage,
  processSierraDonation, processSierraLoanWeek, rollSierraDoctorBill, rollSierraTheft, sierraFoodStorage
} from './sierraRules';
import { calcRequiredLessons } from './educationEngine';
import { isRentOfficeOpen } from './buildingRules';
import { Random } from '../utils/rng';

const GOALS = { wealth: 50, happiness: 50, education: 50, career: 50 };
const fakeRng = (...rolls: number[]) => {
  let i = 0;
  return { next: () => rolls[Math.min(i++, rolls.length - 1)] } as unknown as Random;
};
const meal = (itemId: string) => ({ itemId, happinessBonus: 0 });
const appliance = (id: string, purchasePrice = 400, purchaseSource: OwnedAppliance['purchaseSource'] = 'socket_city'): OwnedAppliance =>
  ({ id, purchasePrice, purchaseSource, condition: purchaseSource === 'socket_city' ? 'new' : 'used' });

describe('Exact 1990 rules', () => {
  let floppy: CampaignBundle;
  let cdrom: CampaignBundle;

  beforeEach(async () => {
    [floppy, cdrom] = await Promise.all([loadCampaign('1990_classic_floppy'), loadCampaign('1990_classic_cdrom')]);
  });
  afterEach(() => { vi.restoreAllMocks(); });

  function start(campaign: CampaignBundle, turn = 1): GameState {
    const state = createInitialGameState(campaign, [{ name: 'Player 1', isAi: false, goals: GOALS }], 'node_low_cost', {}, 12345);
    return { ...state, turn };
  }
  function setup(campaign: CampaignBundle, changes: (p: PlayerState) => void, turn = 1): GameState {
    const state = start(campaign, turn);
    changes(state.players[0]);
    return state;
  }
  function act(state: GameState, campaign: CampaignBundle, action: GameAction): PlayerState {
    return gameReducer(state.players[0], action, {
      campaign, rules: state.rules, turn: state.turn, economicIndex: state.economicIndex, rng: new Random(1), state
    }).updatedPlayer;
  }

  it('runs in the replicas and, without the bugs, in QoL Improved', async () => {
    const qol = await loadCampaign('qol_improved');
    expect(floppy.config.gameRules).toMatchObject({ exactSierraRules: true, fixSierraBugs: false });
    expect(cdrom.config.gameRules).toMatchObject({ exactSierraRules: true, fixSierraBugs: false });
    expect(qol.config.gameRules).toMatchObject({ exactSierraRules: true, fixSierraBugs: true });
    for (const id of ['advanced', 'advanced_2000', 'scrubs']) {
      expect((await loadCampaign(id)).config.gameRules.exactSierraRules, id).toBe(false);
    }
  });

  describe('QoL Improved', () => {
    let qol: CampaignBundle;
    beforeEach(async () => { qol = await loadCampaign('qol_improved'); });

    it('has the helpful interface', () => {
      expect(qol.config.gameRules.helpfulUI).toBe(true);
    });

    it('fires without hurting the player, as the CD-ROM edition does', () => {
      const atWork = (dependability: number) => act(setup(qol, p => {
        p.currentJobId = 'factory_janitor';
        p.currentWage = 8;
        p.dependability = dependability;
        p.happiness = 30;
      }), qol, { type: 'work', jobId: 'factory_janitor' });
      // The CD-ROM edition asks its janitor for 20 dependability, the floppy one for 30
      expect(atWork(15).currentJobId).toBe('factory_janitor');
      expect(atWork(14)).toMatchObject({ currentJobId: null, happiness: 30 });
    });

    it('has tickets that expire after four weekends, or with one outing', () => {
      vi.spyOn(Random.prototype, 'next').mockReturnValue(0.99);
      let state = setup(qol, p => { p.inventory.tickets = { baseball: 8, theatre: 4, concert: 1 }; });
      state = processTurnStart(state, qol);
      expect(state.players[0].weekendResult?.event.key).toBe('events.weekend.ticket_baseball');
      expect(state.players[0].inventory.tickets).toEqual({ baseball: 0, theatre: 3, concert: 0 });
    });

    it('forgets a refrigerator in pawn', () => {
      const state = setup(qol, p => { p.inventory.appliances = [appliance('refrigerator')]; });
      expect(sierraFoodStorage(state.players[0], state)).toBe(6);
      const pawned = act(state, qol, { type: 'pawn_item', item: { id: 'refrigerator' } });
      expect(sierraFoodStorage(pawned, state)).toBe(0);
    });

    it('gives no rest without time', () => {
      const relax = (campaign: CampaignBundle) =>
        act(setup(campaign, p => { p.hoursRemaining = 0; p.relaxation = 20; }), campaign, { type: 'relax' }).relaxation;
      expect(relax(cdrom)).toBe(23);
      expect(relax(qol)).toBe(20);
    });

    it('gives extra credit at once', () => {
      const [student] = setup(qol, p => { p.inventory.appliances = [appliance('computer')]; }).players;
      const degree = qol.education[0];
      expect(calcRequiredLessons(student, degree, qol.config.gameRules)).toBe(degree.lessonsRequired - 1);
    });
  });

  describe('goal scores', () => {
    it('counts the career in steps of ten and the education in nines', () => {
      const rules = floppy.config.gameRules;
      expect(calcCareerProgress(39, true, { rules })).toBe(40);
      expect(calcCareerProgress(80, true, { rules })).toBe(100);
      expect(calcEducationProgress(0, rules)).toBe(0);
      expect(calcEducationProgress(4, rules)).toBe(37);
      expect(calcEducationProgress(11, rules)).toBe(100);
    });

    it('takes unpaid rent off the wealth', () => {
      const { players: [player] } = setup(floppy, p => { p.money = 1000; p.rentDebt = 325; });
      expect(calcLiquidAssets(player, floppy, 0, 1, undefined, floppy.config.gameRules)).toBe(675);
      expect(calcLiquidAssets(player, floppy, 0, 1)).toBe(1000);
    });
  });

  describe('burglary', () => {
    const loot = (p: PlayerState) => {
      p.inventory.appliances = [appliance('refrigerator'), appliance('stereo'), appliance('stereo'), appliance('computer')];
      p.inventory.books = ['atlas'];
    };

    it('takes everything but the kitchen in the floppy edition', () => {
      const { players: [player] } = setup(floppy, loot);
      const theft = rollSierraTheft(player, floppy.config.eventRules.robberyImmuneItemIds, fakeRng(0.74));
      expect(theft.stolenIds).toEqual(['stereo', 'computer', 'atlas']);
      expect(theft.appliances.map(a => a.id)).toEqual(['refrigerator']);
    });

    it('also spares the books and the computer in the CD-ROM edition', () => {
      const { players: [player] } = setup(cdrom, loot);
      expect(rollSierraTheft(player, cdrom.config.eventRules.robberyImmuneItemIds, fakeRng(0.74)).stolenIds).toEqual(['stereo']);
      expect(rollSierraTheft(player, cdrom.config.eventRules.robberyImmuneItemIds, fakeRng(0.75)).stolenIds).toEqual([]);
    });
  });

  it('limits the doctor to what the patient has', () => {
    expect(rollSierraDoctorBill(1000, fakeRng(0.999))).toBe(200);
    expect(rollSierraDoctorBill(499, fakeRng(0.999))).toBe(50);
    expect(rollSierraDoctorBill(20, fakeRng(0.5))).toBe(20);
  });

  describe('repairs', () => {
    it('come one at a time, and only to players with more than $500', () => {
      const breakAll = fakeRng(0);
      const rich = setup(floppy, p => { p.money = 501; p.inventory.appliances = [appliance('stereo'), appliance('vcr')]; }).players[0];
      const repaired = processSierraBreakage(rich, floppy, floppy.config.gameRules, breakAll);
      expect(repaired.turnEvents).toHaveLength(1);
      expect(repaired.money).toBe(481);

      const poor = { ...rich, money: 500 };
      expect(processSierraBreakage(poor, floppy, floppy.config.gameRules, breakAll)).toBe(poor);
    });

    it('come more often to second-hand goods', () => {
      const owner = (source: OwnedAppliance['purchaseSource']) =>
        setup(floppy, p => { p.money = 900; p.inventory.appliances = [appliance('stereo', 400, source)]; }).players[0];
      const roll = () => fakeRng(1 / 40, 0);
      expect(processSierraBreakage(owner('socket_city'), floppy, floppy.config.gameRules, roll()).turnEvents).toHaveLength(0);
      expect(processSierraBreakage(owner('z_mart'), floppy, floppy.config.gameRules, roll()).turnEvents).toHaveLength(1);
    });
  });

  describe('food', () => {
    it('uses a week of groceries even when the player ate out', () => {
      const state = setup(floppy, p => {
        p.inventory.appliances = [appliance('refrigerator')];
        p.inventory.freshFoodUnits = 3;
        p.inventory.fastFoodItems = [meal('fries')];
        p.relaxation = 50;
      });
      vi.spyOn(Random.prototype, 'next').mockReturnValue(0.99);
      expect(processTurnStart(state, floppy).players[0].inventory.freshFoodUnits).toBe(2);
    });

    it('keeps the second Astro Chicken for the week after', () => {
      expect(keepSierraFastFood([meal('astro_chicken'), meal('fries'), meal('astro_chicken')])).toEqual([meal('astro_chicken')]);
    });

    it('is lost with a pawned refrigerator, but keeps while the ticket is open', () => {
      const state = setup(floppy, p => {
        p.inventory.appliances = [appliance('refrigerator')];
        p.inventory.freshFoodUnits = 3;
        p.happiness = 20;
      });
      const pawned = act(state, floppy, { type: 'pawn_item', item: { id: 'refrigerator' } });
      expect(pawned.inventory.freshFoodUnits).toBe(0);
      expect(pawned.happiness).toBe(18);
      expect(sierraFoodStorage(pawned, state)).toBe(6);
    });
  });

  describe('charity', () => {
    const poor = (p: PlayerState) => {
      p.money = 0;
      p.inventory.casualClothesWeeks = 0;
      p.currentJobId = null;
    };

    it('helps in the second week of poverty, with the price of the last uniform', () => {
      const { players: [player] } = setup(floppy, p => { poor(p); p.lastUniform = 'business'; });
      const firstWeek = processSierraDonation(player, 0, floppy, fakeRng(0));
      expect(firstWeek.money).toBe(0);
      const secondWeek = processSierraDonation(firstWeek, 0, floppy, fakeRng(0));
      expect(secondWeek.money).toBe(296);
      expect(secondWeek.nakedTurns).toBe(0);
    });

    it('is more generous in the CD-ROM edition', () => {
      const { players: [player] } = setup(cdrom, p => { poor(p); p.money = 299; p.nakedTurns = 1; });
      expect(processSierraDonation(player, 0, cdrom, fakeRng(0)).money).toBe(299 + 74);
      expect(processSierraDonation(player, 0, floppy, fakeRng(0)).money).toBe(299);
    });
  });

  describe('rent', () => {
    it('is paid apart from the garnishment balance', () => {
      const state = setup(floppy, p => { p.money = 1000; p.rentDebt = 325; p.rentPaidUntilWeek = 8; }, 8);
      const cleared = act(state, floppy, { type: 'rent_transaction' });
      expect([cleared.money, cleared.rentDebt, cleared.rentPaidUntilWeek]).toEqual([675, 0, 8]);
      const paid = act(state, floppy, { type: 'pay_rent_advance' });
      expect([paid.money, paid.rentDebt, paid.rentPaidUntilWeek]).toEqual([675, 325, 12]);
    });

    it('is due every fourth week, also after an extension', () => {
      const late = setup(floppy, p => { p.money = 1000; p.rentPaidUntilWeek = 4; }, 5);
      expect(act(late, floppy, { type: 'rent_transaction' }).rentPaidUntilWeek).toBe(8);
    });

    it('does not keep the office open for debtors', () => {
      const { players: [player], rules } = setup(floppy, p => { p.rentDebt = 325; p.rentPaidUntilWeek = 8; });
      expect(isRentOfficeOpen(player, 6, floppy, rules)).toBe(false);
      expect(isRentOfficeOpen(player, 8, floppy, rules)).toBe(true);
    });
  });

  describe('garnished wages', () => {
    it('pay off a debt smaller than half a shift, and cost $2 otherwise', () => {
      expect(garnishSierraWage(80, 39)).toEqual({ netWage: 41, garnished: 39, rentDebt: 0 });
      expect(garnishSierraWage(80, 40)).toEqual({ netWage: 38, garnished: 42, rentDebt: 0 });
    });

    it('come from a full shift even when time ran out, and end all rent extensions', () => {
      const state = setup(floppy, p => {
        p.currentJobId = 'factory_janitor';
        p.currentWage = 10;
        p.dependability = 30;
        p.hoursRemaining = 1;
        p.rentDebt = 325;
        p.money = 0;
      });
      const worker = act(state, floppy, { type: 'work', jobId: 'factory_janitor' });
      expect(worker.money).toBe(38);
      expect(worker.rentDebt).toBe(285);
      expect(worker.rentExtensionsDeniedPermanently).toBe(true);
    });
  });

  describe('jobs', () => {
    const atWork = (dependability: number) => setup(floppy, p => {
      p.currentJobId = 'factory_janitor';
      p.currentWage = 8;
      p.dependability = dependability;
      p.happiness = 30;
    });

    it('fires below the limit less five, without hurting the player', () => {
      expect(act(atWork(25), floppy, { type: 'work', jobId: 'factory_janitor' }).currentJobId).toBe('factory_janitor');
      const fired = act(atWork(24), floppy, { type: 'work', jobId: 'factory_janitor' });
      expect(fired.currentJobId).toBeNull();
      expect(fired.happiness).toBe(30);
    });

    it('stings on a rejection and pleases on a success', () => {
      const applicant = setup(floppy, p => { p.happiness = 30; p.hoursRemaining = 1; }, 6);
      const rejected = act(applicant, floppy, { type: 'apply', jobId: 'factory_gen_mgr' });
      expect(rejected.happiness).toBe(29);
      expect(rejected.hoursRemaining).toBe(0);

      vi.spyOn(Random.prototype, 'next').mockReturnValue(0);
      const hired = act(applicant, floppy, { type: 'apply', jobId: 'burger_cook' });
      expect(hired.currentJobId).toBe('burger_cook');
      expect(hired.happiness).toBe(33);
      expect(hired.lastUniform).toBe('casual');
    });
  });

  describe('loans', () => {
    const debtor = (credits: number) =>
      setup(floppy, p => { p.loanDebt = 500; p.loanPaymentCredits = credits; p.happiness = 20; }).players[0];
    const week = (p: PlayerState, finished: number, paid: boolean) =>
      processSierraLoanWeek(structuredClone(p), finished, paid, floppy.config.gameRules, floppy);

    it('fall due every fourth week and are overdue a month after a missed payment', () => {
      const due = week(debtor(0), 3, false);
      expect(due.turnEvents.map(e => e.key)).toEqual(['events.loan.due']);

      const missed = week(due, 4, false);
      expect(missed.timesDefaulted).toBe(1);
      expect(missed.turnEvents).toHaveLength(due.turnEvents.length);

      const nextMonth = week({ ...missed, turnEvents: [] }, 7, false);
      expect(nextMonth.turnEvents.map(e => e.key)).toEqual(['events.loan.overdue']);
      expect(nextMonth.happiness).toBe(19);
    });

    it('leave a player alone who paid ahead', () => {
      expect(week(debtor(1), 3, false).turnEvents).toHaveLength(0);
    });

    it('are refused harder without one already running', () => {
      const apply = (loanDebt: number) =>
        act(setup(floppy, p => { p.loanDebt = loanDebt; p.happiness = 20; p.hoursRemaining = 1; }), floppy, { type: 'take_loan' }).happiness;
      expect(apply(0)).toBe(18);
      expect(apply(500)).toBe(19);
    });

    it('count investments, and an overdue payment is no bar', () => {
      const { players: [player] } = setup(floppy, p => {
        p.currentWage = 10;
        p.money = 0;
        p.inventory.stocks.tBills = 100;
        p.loanDebt = 100;
        p.loanPaymentDeadline = 4;
      });
      const assessment = calcLoanAssessment(player, floppy, 6, floppy.config.gameRules, { economicIndex: 0 });
      expect(assessment.estimatedAmount).toBe((10 + 9 - 7) * 100);
    });
  });

  describe('weekends', () => {
    const player = () => setup(floppy, () => {}).players[0];

    it('try each belonging once, in order', () => {
      const owner = player();
      owner.inventory.appliances = [appliance('computer'), appliance('stereo')];
      expect(pickSierraWeekend(owner, 3, undefined, floppy, fakeRng(0)).weekendEvent.key).toBe('events.weekend.durable_stereo');
      expect(pickSierraWeekend(owner, 3, 'events.weekend.durable_stereo', floppy, fakeRng(0)).weekendEvent.key).toBe('events.weekend.random_0');
    });

    it('stay affordable for seven weeks in the CD-ROM edition only', () => {
      const lasVegas = () => fakeRng(36.5 / 44);
      expect(pickSierraWeekend(player(), 3, undefined, floppy, lasVegas()).priceType).toBe('expensive');
      expect(pickSierraWeekend(player(), 7, undefined, cdrom, lasVegas()).priceType).toBe('medium');
      expect(pickSierraWeekend(player(), 8, undefined, cdrom, lasVegas()).priceType).toBe('expensive');
    });

    it('reward the good deeds', () => {
      expect(pickSierraWeekend(player(), 3, undefined, floppy, fakeRng(43.5 / 44, 0.99))).toMatchObject({
        weekendEvent: { key: 'events.weekend.random_43' }, happinessBonus: 4
      });
    });
  });

  it('prints filler unless the market moves', () => {
    const calm = createDefaultEconomySimulationState();
    expect(pickSierraHeadline(calm, fakeRng(0)).key).toBe('newspaper.sierra.25');
    const rush = structuredClone(calm);
    rush.stocks.gold.index = 3;
    expect(pickSierraHeadline(rush, fakeRng(0.74)).key).toBe('newspaper.stocks.gold_up');
    expect(pickSierraHeadline(rush, fakeRng(0.75, 0)).key).toBe('newspaper.sierra.25');
  });

  describe('shopping', () => {
    const at = (nodeBuilding: string, money = 5000) => setup(floppy, p => {
      p.position = floppy.map.nodes.find(n => n.buildingId === nodeBuilding)!.id;
      p.money = money;
      p.happiness = 20;
    });

    it('never rewards appliances, and sells a second computer', () => {
      const state = at('socket_city');
      const once = act(state, floppy, { type: 'buy', itemId: 'computer' });
      expect(once.happiness).toBe(20);
      const twice = act({ ...state, players: [once] }, floppy, { type: 'buy', itemId: 'computer' });
      expect(twice.inventory.appliances).toHaveLength(2);
    });

    it('never rewards books either', () => {
      expect(act(at('z_mart'), floppy, { type: 'buy', itemId: 'atlas' }).happiness).toBe(20);
    });

    it('rewards each kind of ticket once a week', () => {
      const state = at('z_mart');
      let p = act(state, floppy, { type: 'buy', itemId: 'baseball_tickets' });
      p = act({ ...state, players: [p] }, floppy, { type: 'buy', itemId: 'baseball_tickets' });
      p = act({ ...state, players: [p] }, floppy, { type: 'buy', itemId: 'theatre_tickets' });
      expect(p.happiness).toBe(24);
      expect(p.inventory.tickets).toMatchObject({ baseball: 8, theatre: 4 });
    });

    it('sells clothes that last longer at QT', () => {
      expect(act(at('qt_clothing'), floppy, { type: 'buy', itemId: 'dress_clothes' }).inventory.dressClothesWeeks).toBe(13);
      expect(act(at('z_mart'), floppy, { type: 'buy', itemId: 'dress_clothes' }).inventory.dressClothesWeeks).toBe(9);
    });
  });

  describe('extra credit', () => {
    const BOOKS = ['dictionary', 'encyclopedia', 'atlas'];
    const lessons = (p: PlayerState) => calcRequiredLessons(p, floppy.education[0], floppy.config.gameRules);

    it('waits for the next turn after buying a computer or the last book', () => {
      const full = floppy.education[0].lessonsRequired;
      const state = setup(floppy, p => {
        p.position = floppy.map.nodes.find(n => n.buildingId === 'socket_city')!.id;
        p.money = 5000;
      });
      const buyer = act(state, floppy, { type: 'buy', itemId: 'computer' });
      buyer.inventory.books = BOOKS;
      expect(lessons(buyer)).toBe(full);

      vi.spyOn(Random.prototype, 'next').mockReturnValue(0.99);
      const [nextTurn] = processTurnStart({ ...state, players: [buyer] }, floppy).players;
      expect(lessons(nextTurn)).toBe(full - 2);
    });

    it('lasts until the turn ends when the goods are gone', () => {
      const state = setup(floppy, p => { p.inventory.books = BOOKS; });
      vi.spyOn(Random.prototype, 'next').mockReturnValue(0.99);
      const [student] = processTurnStart(state, floppy).players;
      const before = lessons(student);
      expect(before).toBe(floppy.education[0].lessonsRequired - 1);
      student.inventory.books = [];
      expect(lessons(student)).toBe(before);
    });
  });

  describe('bank', () => {
    it('moves what is left when it is less than $100', () => {
      const saver = act(setup(floppy, p => { p.money = 30; }), floppy, { type: 'bank_transaction', amount: 100 });
      expect(saver).toMatchObject({ money: 0, bankSavings: 30 });
    });

    it('charges for the broker once a visit', () => {
      const state = setup(floppy, () => {});
      const once = act(state, floppy, { type: 'open_broker' });
      const twice = act({ ...state, players: [once] }, floppy, { type: 'open_broker' });
      expect(once.hoursRemaining).toBe(58);
      expect(twice.hoursRemaining).toBe(58);
    });
  });
});
