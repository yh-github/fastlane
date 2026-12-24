/** What the home screen promises must be what the engine then does. */
import { describe, it, expect } from 'vitest';
import { loadCampaign } from '../../../engine/dataLoader';
import { gameReducer, type GameAction } from '../../../engine/gameReducer';
import { createInitialGameState, recalculatePlayerEffects, type PlayerState } from '../../../engine/gameState';
import { processHealthAndFoodPhase } from '../../../engine/turn/healthAndFoodPhase';
import { Random } from '../../../utils/rng';
import { describeColdStorage, describeHome, describeMealOptions, getMessLevel } from './homeStatus';

const goals = { wealth: 50, happiness: 50, education: 50, career: 50 };
const appliance = (id: string) => ({ id, purchasePrice: 300, purchaseSource: 'socket_city' as const, condition: 'new' as const });

async function setUp(campaignId: string, change: (player: PlayerState) => void) {
  const campaign = await loadCampaign(campaignId);
  const state = createInitialGameState(campaign, [{ name: 'P', isAi: false, goals }], campaign.housing[0].homeNodeId, {}, 7);
  const player = state.players[0];
  player.money = 500;
  change(player);
  const { rules } = state;
  const home = describeHome({ player, campaign, rules, economicIndex: 20 });
  const act = (action: GameAction) =>
    gameReducer(player, action, { campaign, rules, turn: 1, economicIndex: 20, rng: new Random(5), state }).updatedPlayer;
  return { player, home, act, meals: describeMealOptions(player, campaign) };
}

const SITUATIONS: Record<string, (player: PlayerState) => void> = {
  'a fresh start': () => {},
  'fed and hurt': p => { p.turnFlags.hasEaten = true; p.physicalCondition = 12; p.mentalCondition = 30; p.mess = 7; },
  'fed, with little time left': p => { p.turnFlags.hasEaten = true; p.physicalCondition = 12; p.mentalCondition = 20; p.hoursRemaining = 2; p.mess = 7; },
  'fed and at full health': p => { p.turnFlags.hasEaten = true; p.physicalConditionMax = 40; p.physicalCondition = 40; p.mentalCondition = 20; },
  'starving in a mess': p => { p.physicalCondition = 12; p.mentalCondition = 12; p.mess = 18; },
  'well furnished': p => { p.turnFlags.hasEaten = true; p.physicalCondition = 9; p.mentalCondition = 9; p.mess = 3; p.inventory.appliances = ['color_tv', 'stereo', 'hot_tub', 'refrigerator'].map(appliance); },
};

describe.each(Object.entries(SITUATIONS))('home forecasts for %s', (_name, change) => {
  it.each(['1990_classic_floppy', 'qol_improved', 'advanced', 'advanced_2000', 'scrubs'])('relaxing in %s', async campaignId => {
    const { player, home, act } = await setUp(campaignId, change);
    const after = act({ type: 'relax' });
    expect(player.hoursRemaining - after.hoursRemaining).toBe(home.relax.hours);
    if (player.physicalCondition === undefined) {
      expect(after.relaxation - player.relaxation).toBe(home.relax.relaxation);
      return;
    }
    expect(after.physicalCondition! - player.physicalCondition).toBeCloseTo(home.relax.physical);
    expect(after.mentalCondition! - player.mentalCondition!).toBeCloseTo(home.relax.mental);
    expect((after.mess || 0) - (player.mess || 0)).toBe(home.relax.mess);
    if (home.relax.maxPhysical > 0) {
      expect(after.physicalConditionMax! - player.physicalConditionMax!).toBeCloseTo(home.relax.maxPhysical);
    }
  });

  it.each(['advanced', 'advanced_2000'])('cleaning in %s', async campaignId => {
    const { player, home, act } = await setUp(campaignId, p => { change(p); p.mess = 30; });
    const cleaned = act({ type: 'clean' });
    expect(home.clean.isDisabled).toBe(false);
    expect(player.hoursRemaining - cleaned.hoursRemaining).toBe(home.clean.hours);
    expect(player.physicalCondition! - cleaned.physicalCondition!).toBeCloseTo(home.clean.physicalCost);
    expect(30 - cleaned.mess!).toBeGreaterThanOrEqual(home.clean.minRemoved);
    expect(30 - cleaned.mess!).toBeLessThanOrEqual(home.clean.maxRemoved);

    const serviced = act({ type: 'call_cleaning_service' });
    expect(player.money - serviced.money).toBe(home.service.price);
    expect(player.hoursRemaining - serviced.hoursRemaining).toBe(home.service.hours);
  });
});

describe('meal options', () => {
  it('picks the best meal there is equipment and time for', async () => {
    const methodWith = async (appliances: string[], hoursRemaining: number) => {
      const { meals } = await setUp('advanced_2000', p => {
        p.hoursRemaining = hoursRemaining;
        p.inventory.freshFoodUnits = 1;
        p.inventory.appliances = appliances.map(appliance);
      });
      return meals.fresh;
    };
    expect(await methodWith(['stove', 'microwave'], 20)).toMatchObject({ method: 'home_cooked', canPrepare: true });
    expect(await methodWith(['stove', 'microwave'], 1)).toMatchObject({ method: 'microwave', canPrepare: true });
    expect(await methodWith([], 20)).toMatchObject({ method: 'cold_meal', canPrepare: true });
    expect(await methodWith([], 0)).toMatchObject({ canPrepare: false });
  });
});

describe('cold storage', () => {
  const broken = (id: string) => ({ ...appliance(id), isBroken: true });
  const KITCHENS = {
    'nothing': [],
    'a refrigerator': [appliance('refrigerator')],
    'a broken refrigerator': [broken('refrigerator')],
    'only a freezer': [appliance('freezer')],
    'both': [appliance('refrigerator'), appliance('freezer')],
    'a broken refrigerator and a freezer': [broken('refrigerator'), appliance('freezer')],
  };

  it.each(['advanced', 'advanced_2000', 'scrubs'])('foresees what spoils in %s', async campaignId => {
    const campaign = await loadCampaign(campaignId);
    for (const [kitchen, appliances] of Object.entries(KITCHENS)) {
      for (const units of [0, 3, 6, 7, 20]) {
        const state = createInitialGameState(campaign, [{ name: 'P', isAi: false, goals }], campaign.housing[0].homeNodeId, {}, 7);
        Object.assign(state.players[0].inventory, { appliances, freshFoodUnits: units });
        const player = recalculatePlayerEffects(state.players[0], campaign);
        const { spoiling } = describeColdStorage(player, campaign);

        const storage = player.activeEffects['set_food_storage'] || 0;
        const after = processHealthAndFoodPhase(structuredClone(player), state, campaign, new Random(5), undefined, storage);
        const spoiled = after.turnEvents.find(e => /foodSpoiled\.(noFridge|ateSpoiled|tooMuch)/.test(e.key));
        expect(spoiling, `${kitchen}, ${units} units`).toBe(spoiled?.params?.amount ?? 0);
      }
    }
  });
});

describe('mess levels', () => {
  it('changes just above each threshold', () => {
    expect([0, 3, 4, 10, 11, 21, 31, 41, 51, 61].map(mess => getMessLevel(mess).label)).toEqual([
      'Spotless', 'Spotless', 'Minor Mess', 'Minor Mess', 'Messy', 'Flies Appearing!', 'Fly Swarm Warning!',
      'Pest & Cockroach Swarm!', 'Severe Cockroach Infestation!', 'Biohazard Emergency!'
    ]);
  });
});
