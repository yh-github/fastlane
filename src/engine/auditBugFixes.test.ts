import { describe, it, expect } from 'vitest';
import { gameReducer } from './gameReducer';
import { processControllerAction } from './gameController';
import { ensurePlayerCurios } from './curioCatalog';
import { resolveWeekendChoice } from './weekendEngine';
import { collectItemEffects } from './synergyEngine';
import { checkEventPreconditions } from './debugEvents';
import { getLogCategories } from '../utils/logCategorizer';
import { calculateStatDiffsAndAnimate } from '../hooks/gameEngine/statDiffTracker';
import { Random } from '../utils/rng';
import {
  TEST_BASE_GAME_RULES,
  TEST_ADVANCED_GAME_RULES,
  TEST_ADVANCED_CAMPAIGN_CONFIG,
  createMockCampaign,
  createTestGameState,
  createTestPlayer,
} from './testFactories';

describe('Audit Bug Fixes Regression Tests', () => {
  it('rejects pawning unowned items by item or itemId instead of minting phantom cash', () => {
    const campaign = createMockCampaign({
      items: [{ id: 'color_tv', name: 'Color TV', category: 'appliance', basePrice: 400, happinessBonus: 1 }],
    });
    const basePlayer = createTestPlayer();
    const player = createTestPlayer({
      money: 100,
      inventory: { ...basePlayer.inventory, appliances: [], books: [], pawnedItems: [] },
    });
    const state = createTestGameState(campaign, [], 'node_1');
    state.players = [player];
    const ctx = {
      campaign,
      rules: { ...TEST_BASE_GAME_RULES },
      turn: 1,
      economicIndex: 0,
      rng: new Random(1),
      state,
    };

    const resById = gameReducer(player, { type: 'pawn', itemId: 'color_tv' }, ctx);
    expect(resById.updatedPlayer.money).toBe(100);
    expect(resById.updatedPlayer.inventory.pawnedItems).toHaveLength(0);
    expect((resById.actionLog as any)?.key).toBe('action.error.itemNotOwned');

    const resByObj = gameReducer(
      player,
      { type: 'pawn_item', item: { id: 'color_tv', purchasePrice: 400 }, value: 160 },
      ctx
    );
    expect(resByObj.updatedPlayer.money).toBe(100);
    expect(resByObj.updatedPlayer.inventory.pawnedItems).toHaveLength(0);
    expect((resByObj.actionLog as any)?.key).toBe('action.error.itemNotOwned');
  });

  it('rejects negative count in pawn_knick_knacks', () => {
    const campaign = createMockCampaign();
    const basePlayer = createTestPlayer();
    const player = createTestPlayer({
      money: 50,
      inventory: { ...basePlayer.inventory, knickKnacks: 2, uninspectedKnickKnacks: 1, curios: [] },
    });
    const state = createTestGameState(campaign, [], 'node_1');
    state.players = [player];
    const res = gameReducer(player, { type: 'pawn_knick_knacks', count: -3, valuePerItem: 10 }, {
      campaign,
      rules: { ...TEST_BASE_GAME_RULES },
      turn: 1,
      economicIndex: 0,
      rng: new Random(1),
      state,
    });
    expect(res.updatedPlayer.money).toBe(50);
    expect(res.updatedPlayer.inventory.uninspectedKnickKnacks).toBe(1);
  });

  it('ensurePlayerCurios does not mutate input player and generates deterministic IDs', () => {
    const input = { inventory: { curios: undefined as any[] | undefined, knickKnacks: 2 } };
    const first = ensurePlayerCurios(input, 3);
    const second = ensurePlayerCurios(input, 3);
    expect(input.inventory.curios).toBeUndefined();
    expect(first).toHaveLength(2);
    expect(first).toEqual(second);
    expect(first[0].id).toContain('_w3_0');
  });

  it('resolveWeekendChoice does not mutate input weekendDecks or enrolledClasses and ignores *_req keys', () => {
    const campaign = createMockCampaign({
      config: TEST_ADVANCED_CAMPAIGN_CONFIG as any,
      education: [{ id: 'eng', name: 'Engineering', baseTuitionFee: 100, lessonsRequired: 5, prerequisites: [], rewards: { happiness: 0, dependability: 5, maxDepBoost: 5, maxExpBoost: 5 } }],
    });
    const player = createTestPlayer({
      enrolledClasses: { eng_req: 5, eng: 1 },
      degrees: [],
      weekendDecks: {
        cheap: { drawPile: ['cheap_1'], discardPile: [] },
        medium: { drawPile: [], discardPile: [] },
        expensive: { drawPile: [], discardPile: [] },
        free: { drawPile: [], discardPile: [] },
      },
      offeredWeekendCards: [
        {
          id: 'weekend_cramming_sprint',
          title: 'Cram',
          description: '',
          tier: 'free',
          type: 'study',
          costMin: 0,
          costMax: 0,
          potentialBonusMin: 0,
          potentialBonusMax: 0,
        } as any,
      ],
    });

    const updated = resolveWeekendChoice(
      player,
      'weekend_cramming_sprint',
      new Random(7),
      { ...TEST_ADVANCED_GAME_RULES },
      campaign.config.statRules,
      campaign,
      2
    );

    expect(player.enrolledClasses).toEqual({ eng_req: 5, eng: 1 });
    expect(updated.enrolledClasses.eng).toBe(21);
    expect(updated.degrees).not.toContain('eng_req');
    expect(player.weekendDecks?.cheap.drawPile).toEqual(['cheap_1']);
  });

  it('collectItemEffects only applies the single best working TV instead of stacking crt_tv and plasma_tv', () => {
    const campaign = createMockCampaign({
      items: [
        { id: 'crt_tv', name: 'CRT TV', category: 'appliance', basePrice: 400, happinessBonus: 1, lifestyleValue: 5, effects: [{ trigger: 'on_relax', stat: 'mental', value: 2 }] },
        { id: 'plasma_tv', name: 'Plasma TV', category: 'appliance', basePrice: 1500, happinessBonus: 2, lifestyleValue: 12, effects: [{ trigger: 'on_relax', stat: 'mental', value: 4 }] },
      ],
    });
    const basePlayer = createTestPlayer();
    const player = createTestPlayer({
      inventory: {
        ...basePlayer.inventory,
        appliances: [
          { id: 'crt_tv', purchasePrice: 400, purchaseSource: 'socket_city', condition: 'new' },
          { id: 'plasma_tv', purchasePrice: 1500, purchaseSource: 'socket_city', condition: 'new' },
        ],
      },
    });
    const effects = collectItemEffects(player, campaign, 'on_relax');
    expect(effects.get('mental')).toBe(4);
  });

  it('Advanced study rejects unenrolled degrees', () => {
    const campaign = createMockCampaign({
      config: TEST_ADVANCED_CAMPAIGN_CONFIG as any,
      education: [{ id: 'cs_degree', name: 'CS', baseTuitionFee: 100, lessonsRequired: 4, prerequisites: [], rewards: { happiness: 0, dependability: 5, maxDepBoost: 5, maxExpBoost: 5 } }],
    });
    const player = createTestPlayer({ hoursRemaining: 20, enrolledClasses: {} });
    const state = createTestGameState(campaign, [], 'node_uni');
    state.players = [player];
    const res = gameReducer(player, { type: 'study', degreeId: 'cs_degree' }, {
      campaign,
      rules: { ...TEST_ADVANCED_GAME_RULES },
      turn: 1,
      economicIndex: 0,
      rng: new Random(1),
      state,
    });
    expect(res.updatedPlayer.hoursRemaining).toBe(20);
    expect((res.actionLog as any)?.key).toBe('action.error.cannotStudy');
  });

  it('move does not trigger street robbery at 0 hours and does not mutate debugQueue', () => {
    const campaign = createMockCampaign({
      map: {
        width: 500,
        height: 500,
        nodes: [
          { id: 'node_bank', buildingId: 'bank', x: 0, y: 0, connections: ['node_park'] },
          { id: 'node_park', x: 100, y: 0, connections: ['node_bank'] },
        ],
      },
    });
    const basePlayer = createTestPlayer();
    const player = createTestPlayer({
      position: 'node_bank',
      hoursRemaining: 0,
      money: 500,
      turnFlags: { ...basePlayer.turnFlags, enteredBuildingThisTurn: 'bank' },
    });
    const state = createTestGameState(campaign, [], 'node_bank');
    state.players = [player];
    state.debugQueue = [{ id: 'dbg_1', type: 'street_robbery', playerId: player.id }];

    const res = gameReducer(player, { type: 'move', nodeId: 'node_park' }, {
      campaign,
      rules: { ...TEST_BASE_GAME_RULES },
      turn: 10,
      economicIndex: 0,
      rng: new Random(1),
      state,
    });
    expect(res.updatedPlayer.money).toBe(500);
    expect(state.debugQueue).toHaveLength(1);
    expect((res.actionLog as any)?.key).toBe('action.error.notEnoughTime');
  });

  it('gameController move sets insideBuilding to false for non-building destination', () => {
    const campaign = createMockCampaign({
      map: {
        width: 500,
        height: 500,
        nodes: [
          { id: 'node_bank', buildingId: 'bank', x: 0, y: 0, connections: ['node_park'] },
          { id: 'node_park', x: 100, y: 0, connections: ['node_bank'] },
        ],
      },
    });
    const player = createTestPlayer({ position: 'node_bank', hoursRemaining: 20 });
    const state = createTestGameState(campaign, [], 'node_bank');
    state.players = [player];
    const res = processControllerAction(state, campaign, 0, true, { type: 'move', nodeId: 'node_park' });
    expect(res.insideBuilding).toBe(false);
  });

  it('getLogCategories does not throw when params.diff is a number', () => {
    expect(() =>
      getLogCategories({ week: 1, event: { key: 'action.test', params: { diff: 10 } } } as any)
    ).not.toThrow();
  });

  it('checkEventPreconditions treats penthouse as immune to apartment_robbery', () => {
    const campaign = createMockCampaign({
      housing: [
        { id: 'low_cost', name: 'Low Cost', baseRent: 325, lifestyleValue: 0, isRobberyImmune: false, homeNodeId: 'node_1', description: '' },
        { id: 'penthouse', name: 'Penthouse', baseRent: 1200, lifestyleValue: 30, isRobberyImmune: true, homeNodeId: 'node_1', description: '' },
      ],
    });
    const basePlayer = createTestPlayer();
    const player = createTestPlayer({
      currentHousingId: 'penthouse',
      inventory: { ...basePlayer.inventory, appliances: [{ id: 'tv', purchasePrice: 300, purchaseSource: 'socket_city' }] },
    });
    const state = createTestGameState(campaign, [], 'node_1');
    state.players = [player];
    state.turn = 10;
    const res = checkEventPreconditions('apartment_robbery', state, campaign, player);
    expect(res.allowed).toBe(false);
  });

  it('calculateStatDiffsAndAnimate formats negative money as -$50', () => {
    const oldP = createTestPlayer({ money: 100 });
    const newP = createTestPlayer({ money: 50 });
    const diff = calculateStatDiffsAndAnimate(newP, oldP, { ...TEST_BASE_GAME_RULES, enableAnimations: false }, () => {});
    expect(diff).toBe(' (-$50)');
  });
});
