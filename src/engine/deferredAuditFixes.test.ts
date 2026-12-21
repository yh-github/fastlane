import { describe, it, expect } from 'vitest';
import { validateConfig, loadCampaign } from './dataLoader';
import { processRentDebt } from './economyEngine';
import { processAdvancedHealthAndFood } from './turn/healthAndFoodPhase';
import { calcWorkShiftSummary } from './job/jobShiftSummary';
import { getBusyWeekModifiers } from './job/jobBusyWeek';
import { gameReducer } from './gameReducer';
import { Random } from '../utils/rng';
import {
  TEST_ADVANCED_CAMPAIGN_CONFIG,
  TEST_ADVANCED_GAME_RULES,
  TEST_BASE_CAMPAIGN_CONFIG,
  createMockCampaign,
  createTestGameState,
  createTestPlayer,
} from './testFactories';

describe('Config fail-fast validation & deferred audit fixes', () => {
  it('validateConfig rejects missing winConditions element fields', () => {
    const bad = structuredClone(TEST_BASE_CAMPAIGN_CONFIG) as any;
    bad.winConditions = [{ stat: 'wealth', target: 100 }]; // missing label
    expect(() => validateConfig(bad)).toThrow(/winConditions\[0\] missing "label"/);
  });

  it('validateConfig rejects missing newly-required gameRules keys', () => {
    const bad = structuredClone(TEST_BASE_CAMPAIGN_CONFIG) as any;
    delete bad.gameRules.enableParkSystem;
    expect(() => validateConfig(bad)).toThrow(/gameRules\.enableParkSystem/);
  });

  it('validateConfig rejects missing advanced workMistake* and career* statRules keys', () => {
    const bad = structuredClone(TEST_ADVANCED_CAMPAIGN_CONFIG) as any;
    delete bad.statRules.careerTierCaps;
    expect(() => validateConfig(bad)).toThrow(/statRules\.careerTierCaps/);

    const bad2 = structuredClone(TEST_ADVANCED_CAMPAIGN_CONFIG) as any;
    delete bad2.statRules.workMistakeGrindThresholdBonus;
    expect(() => validateConfig(bad2)).toThrow(/statRules\.workMistakeGrindThresholdBonus/);
  });

  it('loadCampaign detects circular baseCampaign dependencies', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ...TEST_BASE_CAMPAIGN_CONFIG, baseCampaign: 'loop_a' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;
    try {
      await expect(loadCampaign('loop_a')).rejects.toThrow(/Circular baseCampaign/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('processRentDebt clamps totalGarnished to wageEarned on tiny paychecks', () => {
    const p1 = createTestPlayer({ rentDebt: 100 });
    const [u1, net1, garn1] = processRentDebt(p1, 1);
    expect(net1).toBe(0);
    expect(garn1).toBe(1);
    expect(net1 + garn1).toBe(1);
    expect(u1.rentDebt).toBe(100);

    const p2 = createTestPlayer({ rentDebt: 100 });
    const [u2, net2, garn2] = processRentDebt(p2, 2);
    expect(net2).toBe(0);
    expect(garn2).toBe(2);
    expect(net2 + garn2).toBe(2);
    expect(u2.rentDebt).toBe(99);
  });

  it('healthAndFoodPhase does not double-eat cans or inflict spoiled sickness when alreadyAteThisTurn is true', () => {
    const campaign = createMockCampaign({ config: TEST_ADVANCED_CAMPAIGN_CONFIG as any });
    const base = createTestPlayer();
    const player = createTestPlayer({
      physicalCondition: 50,
      physicalConditionMax: 50,
      mentalCondition: 50,
      mentalConditionMax: 50,
      activeEffects: { set_food_storage: 0 },
      inventory: { ...base.inventory, freshFoodUnits: 2, cannedFoodUnits: 1, fastFoodItems: [] },
      turnFlags: { ...base.turnFlags, hasEaten: true },
    });
    const state = createTestGameState(campaign, [], 'node_1');
    state.rules = { ...TEST_ADVANCED_GAME_RULES };
    state.players = [player];

    const res = processAdvancedHealthAndFood(player, state, campaign, new Random(1), undefined, 0, player);
    expect(res.inventory.freshFoodUnits).toBe(0);
    expect(res.inventory.cannedFoodUnits).toBe(1); // Not consumed because alreadyAteThisTurn
    expect(res.physicalConditionMax).toBe(50);
  });

  it('healthAndFoodPhase emits cannedFoodConsumed event when living off canned rations', () => {
    const campaign = createMockCampaign({ config: TEST_ADVANCED_CAMPAIGN_CONFIG as any });
    const base = createTestPlayer();
    const player = createTestPlayer({
      physicalCondition: 50,
      physicalConditionMax: 50,
      mentalCondition: 50,
      mentalConditionMax: 50,
      activeEffects: { set_food_storage: 0 },
      inventory: { ...base.inventory, freshFoodUnits: 0, cannedFoodUnits: 2, fastFoodItems: [] },
      turnFlags: { ...base.turnFlags, hasEaten: false },
    });
    const state = createTestGameState(campaign, [], 'node_1');
    state.rules = { ...TEST_ADVANCED_GAME_RULES };
    state.players = [player];

    const res = processAdvancedHealthAndFood(player, state, campaign, new Random(1), undefined, 0, player);
    expect(res.inventory.cannedFoodUnits).toBe(1);
    const cannedEvent = res.turnEvents.find(e => e.key === 'events.cannedFoodConsumed');
    expect(cannedEvent).toBeDefined();
    expect(cannedEvent?.modifications).toEqual([
      { stat: 'maxPhysical', diff: -1 },
      { stat: 'mental', diff: -1 },
    ]);
  });

  it('jobShiftSummary applies Busy Week bonuses matching jobShiftExecution', () => {
    const busyMods = getBusyWeekModifiers({ enableBusyWeeks: true }, true);
    expect(busyMods.wageMultiplier).toBe(1.15);
    expect(busyMods.workPhysicalBonus).toBe(0.5);
    expect(busyMods.workDepBonus).toBe(1.5);
    expect(busyMods.workExpBonus).toBe(0.5);

    const job: any = {
      id: 'cook',
      title: 'Cook',
      locationId: 'burger_palace',
      baseWage: 10,
      requirements: { experience: 0, dependability: 0, degrees: [] },
      tags: ['frontline_service'],
    };
    const player = createTestPlayer({ currentJobId: 'cook', currentWage: 10, hoursRemaining: 20 });
    const rules = { ...TEST_ADVANCED_GAME_RULES, enableBusyWeeks: true };
    const normal = calcWorkShiftSummary(player, job, 6, rules, TEST_ADVANCED_CAMPAIGN_CONFIG.statRules, undefined, undefined, false);
    const busy = calcWorkShiftSummary(player, job, 6, rules, TEST_ADVANCED_CAMPAIGN_CONFIG.statRules, undefined, undefined, true);

    const nWork = normal.modes.find(m => m.id === 'work_work')!;
    const bWork = busy.modes.find(m => m.id === 'work_work')!;
    expect(bWork.physCost).toBe(nWork.physCost + 0.5);
    expect(bWork.rewardDep).toBe(nWork.rewardDep + 1.5);
    expect(bWork.rewardExp).toBe(nWork.rewardExp + 0.5);
    expect(bWork.wage).toBeGreaterThan(nWork.wage);
    expect(busy.modes.find(m => m.id === 'look_busy')?.disabled).toBe(true);
  });

  it('hospitalActions handles urgent care, therapy, and donate blood cleanly', () => {
    const campaign = createMockCampaign({
      config: TEST_ADVANCED_CAMPAIGN_CONFIG as any,
      jobs: [{ id: 'doc', title: 'Doctor', locationId: 'hospital', baseWage: 30, requirements: { experience: 0, dependability: 0, degrees: [], uniform: 'business' }, perks: [], tags: ['clinical'] }],
    });
    const base = createTestPlayer();
    const player = createTestPlayer({
      position: 'node_hospital',
      hoursRemaining: 30,
      money: 200,
      physicalCondition: 15,
      physicalConditionMax: 50,
      mentalCondition: 15,
      mentalConditionMax: 50,
      currentJobId: 'doc',
      inventory: { ...base.inventory },
    });
    const state = createTestGameState(campaign, [], 'node_hospital');
    state.players = [player];
    const ctx = {
      campaign,
      rules: { ...TEST_ADVANCED_GAME_RULES, hospitalEmployeeHealthcare: true },
      turn: 1,
      economicIndex: 0,
      rng: new Random(1),
      state,
    };

    const uc = gameReducer(player, { type: 'hospital_urgent_care' }, ctx);
    expect(uc.updatedPlayer.physicalCondition).toBeGreaterThan(player.physicalCondition!);

    const th = gameReducer(player, { type: 'hospital_therapy' }, ctx);
    expect(th.updatedPlayer.mentalCondition).toBeGreaterThan(player.mentalCondition!);

    const donor = { ...player, physicalCondition: 40, money: 50 };
    const db = gameReducer(donor, { type: 'hospital_donate_blood' }, ctx);
    expect(db.updatedPlayer.money).toBeGreaterThan(50);
  });
});
