import { describe, it, expect } from 'vitest';
import {
  handleRelaxAction,
  handleCleanAction,
  handleCleaningServiceAction,
  handleChangeClothesAction,
  calcKitchenMealParameters,
  calcHostMessGenerated,
  handlePrepMealAction,
} from './homeActions';
import {
  createMockCampaign,
  createTestPlayer,
  TEST_ADVANCED_CAMPAIGN_CONFIG,
  TEST_ADVANCED_GAME_RULES,
} from '../testFactories';
import { Random } from '../../utils/rng';
import type { ReducerContext } from './types';

function makeAdvancedContext(overrides?: Partial<ReducerContext>): ReducerContext {
  const campaign = createMockCampaign({
    config: TEST_ADVANCED_CAMPAIGN_CONFIG as any,
    housing: [
      { id: 'low_cost', name: 'Low-Cost Housing', baseRent: 300, spaceCap: 200, isRobberyImmune: false, homeNodeId: 'node_home', description: '' } as any,
    ],
    map: {
      width: 800,
      height: 600,
      nodes: [
        { id: 'node_home', x: 100, y: 100, buildingId: 'home', connections: [] },
        { id: 'node_qt', x: 200, y: 100, buildingId: 'qt_clothing', connections: [] },
        { id: 'node_bank', x: 300, y: 100, buildingId: 'bank', connections: [] },
      ],
    },
    items: [
      { id: 'burger', name: 'Burger', category: 'food', subcategory: 'fast_food', basePrice: 10, happinessBonus: 0 } as any,
      { id: 'refrigerator', name: 'Refrigerator', category: 'appliance', tags: ['refrigerator'], basePrice: 400 } as any,
      { id: 'freezer', name: 'Freezer', category: 'appliance', tags: ['freezer'], basePrice: 250 } as any,
      { id: 'stove', name: 'Stove', category: 'appliance', tags: ['stove'], basePrice: 300 } as any,
      { id: 'microwave', name: 'Microwave', category: 'appliance', tags: ['microwave'], basePrice: 200 } as any,
      { id: 'dishwasher', name: 'Dishwasher', category: 'appliance', tags: ['dishwasher'], basePrice: 350 } as any,
    ],
  });

  return {
    campaign,
    rules: { ...TEST_ADVANCED_GAME_RULES, usePhysicalMentalConditions: true, trackMess: true, trackSocial: true } as any,
    turn: 2,
    economicIndex: 0,
    rng: new Random(42),
    state: {} as any,
    ...overrides,
  };
}

describe('homeActions', () => {
  describe('guards for relax, clean, cleaning service', () => {
    it('blocks relax when player has 0 hours remaining', () => {
      const ctx = makeAdvancedContext();
      const player = createTestPlayer({ hoursRemaining: 0 }, ctx.campaign);
      const res = handleRelaxAction(player, { type: 'relax' }, ctx);
      expect(res.actionLog).toMatchObject({ key: 'action.error.notEnoughTimeRelax' });
      expect(res.nextPlayer.hoursRemaining).toBe(0);
    });

    it('blocks clean when apartment is already clean (mess <= 0)', () => {
      const ctx = makeAdvancedContext();
      const player = createTestPlayer({ mess: 0, hoursRemaining: 10 }, ctx.campaign);
      const res = handleCleanAction(player, { type: 'clean' }, ctx);
      expect(res.actionLog).toMatchObject({ key: 'action.error.alreadyClean' });
      expect(res.nextPlayer.hoursRemaining).toBe(10);
    });

    it('blocks clean when player is too exhausted (physicalCondition - cleanCost < 1)', () => {
      const ctx = makeAdvancedContext();
      const player = createTestPlayer({ mess: 10, hoursRemaining: 10, physicalCondition: 1.5, physicalConditionMax: 10 }, ctx.campaign);
      const res = handleCleanAction(player, { type: 'clean' }, ctx);
      expect(res.actionLog).toMatchObject({ key: 'action.error.tooExhausted' });
      expect(res.nextPlayer.mess).toBe(10);
    });

    it('blocks cleaning service when already clean or cannot afford price/time', () => {
      const ctx = makeAdvancedContext();
      const cleanPlayer = createTestPlayer({ mess: 0, money: 500, hoursRemaining: 10 }, ctx.campaign);
      expect(handleCleaningServiceAction(cleanPlayer, { type: 'call_cleaning_service' }, ctx).actionLog).toMatchObject({
        key: 'action.error.alreadyClean',
      });

      const noTimePlayer = createTestPlayer({ mess: 12, money: 500, hoursRemaining: 0 }, ctx.campaign);
      expect(handleCleaningServiceAction(noTimePlayer, { type: 'call_cleaning_service' }, ctx).actionLog).toMatchObject({
        key: 'action.error.notEnoughTimeClean',
      });

      const brokePlayer = createTestPlayer({ mess: 12, money: 1, hoursRemaining: 10 }, ctx.campaign);
      expect(handleCleaningServiceAction(brokePlayer, { type: 'call_cleaning_service' }, ctx).actionLog).toMatchObject({
        key: 'action.error.notEnoughMoneyCleanService',
      });
    });

    it('charges money/time and reduces mess by 10 when calling cleaning service succeeds', () => {
      const ctx = makeAdvancedContext();
      const player = createTestPlayer({ mess: 14, money: 500, hoursRemaining: 10 }, ctx.campaign);
      const res = handleCleaningServiceAction(player, { type: 'call_cleaning_service' }, ctx);
      expect(res.actionLog).toMatchObject({ key: 'action.callCleaningService' });
      expect(res.nextPlayer.mess).toBe(4);
      expect(res.nextPlayer.money).toBeLessThan(500);
      expect(res.nextPlayer.hoursRemaining).toBeLessThan(10);
    });
  });

  describe('handleChangeClothesAction', () => {
    it('rejects changing into clothes the player does not own', () => {
      const ctx = makeAdvancedContext();
      const player = createTestPlayer(
        {
          inventory: {
            ...createTestPlayer({}, ctx.campaign).inventory,
            dressClothesWeeks: 0,
            selectedClothes: 'casual',
          },
        },
        ctx.campaign
      );
      const res = handleChangeClothesAction(player, { type: 'change_clothes', clothes: 'dress' }, ctx);
      expect(res.actionLog).toMatchObject({ key: 'action.clothes.notOwned', params: { clothes: 'dress' } });
      expect(res.nextPlayer.inventory.selectedClothes).toBe('casual');
    });

    it('enforces homeOnly and homeOrStore policies and autoBest block', () => {
      const ctx = makeAdvancedContext();
      const baseInv = {
        ...createTestPlayer({}, ctx.campaign).inventory,
        casualClothesWeeks: 3,
        dressClothesWeeks: 3,
        selectedClothes: 'casual' as const,
      };
      const atBank = createTestPlayer({ position: 'node_bank', inventory: baseInv }, ctx.campaign);
      const atStore = createTestPlayer({ position: 'node_qt', inventory: baseInv }, ctx.campaign);
      const atHome = createTestPlayer({ position: 'node_home', currentHousingId: 'low_cost', inventory: baseInv }, ctx.campaign);

      expect(
        handleChangeClothesAction(atHome, { type: 'change_clothes', clothes: 'dress' }, {
          ...ctx,
          rules: { ...ctx.rules, autoEquipBestClothes: true, clothesSwitching: 'autoBest' } as any,
        }).actionLog
      ).toMatchObject({ key: 'action.clothes.autoEquipActive' });

      expect(
        handleChangeClothesAction(atStore, { type: 'change_clothes', clothes: 'dress' }, {
          ...ctx,
          rules: { ...ctx.rules, autoEquipBestClothes: false, clothesSwitching: 'homeOnly' } as any,
        }).actionLog
      ).toMatchObject({ key: 'action.clothes.homeOnly' });

      expect(
        handleChangeClothesAction(atBank, { type: 'change_clothes', clothes: 'dress' }, {
          ...ctx,
          rules: { ...ctx.rules, autoEquipBestClothes: false, clothesSwitching: 'homeOrStore' } as any,
        }).actionLog
      ).toMatchObject({ key: 'action.clothes.homeOrStoreOnly' });

      const okAtStore = handleChangeClothesAction(atStore, { type: 'change_clothes', clothes: 'dress' }, {
        ...ctx,
        rules: { ...ctx.rules, autoEquipBestClothes: false, clothesSwitching: 'homeOrStore' } as any,
      });
      expect(okAtStore.actionLog).toMatchObject({ key: 'action.clothes.changed', params: { clothes: 'dress' } });
      expect(okAtStore.nextPlayer.inventory.selectedClothes).toBe('dress');
    });
  });

  describe('calcKitchenMealParameters & calcHostMessGenerated', () => {
    it('adjusts prep times and mess based on standalone freezer, microwave, and dishwasher', () => {
      const ctx = makeAdvancedContext();
      const baseInv = createTestPlayer({}, ctx.campaign).inventory;

      const bare = calcKitchenMealParameters(createTestPlayer({ inventory: { ...baseInv, appliances: [] } }, ctx.campaign), ctx.campaign);
      expect(bare.homeCookedTime).toBe(2.5);
      expect(bare.homeCookedMess).toBe(2);
      expect(bare.cannedTime).toBe(1.0);
      expect(bare.cannedMess).toBe(1);

      const standaloneFreezer = calcKitchenMealParameters(
        createTestPlayer({ inventory: { ...baseInv, appliances: [{ id: 'freezer', purchasePrice: 250, purchaseSource: 'socket_city' }] } }, ctx.campaign),
        ctx.campaign
      );
      expect(standaloneFreezer.isStandaloneFreezer).toBe(true);
      expect(standaloneFreezer.homeCookedTime).toBe(3.5);
      expect(standaloneFreezer.coldMealTime).toBe(3.0);

      const fullKitchen = calcKitchenMealParameters(
        createTestPlayer(
          {
            inventory: {
              ...baseInv,
              appliances: [
                { id: 'refrigerator', purchasePrice: 400, purchaseSource: 'socket_city' },
                { id: 'stove', purchasePrice: 300, purchaseSource: 'socket_city' },
                { id: 'microwave', purchasePrice: 200, purchaseSource: 'socket_city' },
                { id: 'dishwasher', purchasePrice: 350, purchaseSource: 'socket_city' },
              ],
            },
          },
          ctx.campaign
        ),
        ctx.campaign
      );
      expect(fullKitchen.homeCookedTime).toBe(1.5);
      expect(fullKitchen.homeCookedMess).toBe(0);
      expect(fullKitchen.microwaveMess).toBe(0);
      expect(fullKitchen.cannedTime).toBe(0.5);
      expect(fullKitchen.cannedMess).toBe(0);

      expect(calcHostMessGenerated(0, true)).toBe(0);
      expect(calcHostMessGenerated(6, false)).toBe(6);
      expect(calcHostMessGenerated(6, true)).toBe(4);
    });
  });

  describe('handlePrepMealAction', () => {
    it('enforces missing food, appliance, exhaustion, and time guards', () => {
      const ctx = makeAdvancedContext();
      const baseInv = createTestPlayer({}, ctx.campaign).inventory;

      const noFood = createTestPlayer({ inventory: { ...baseInv, freshFoodUnits: 0, cannedFoodUnits: 0, fastFoodItems: [] } }, ctx.campaign);
      expect(handlePrepMealAction(noFood, { type: 'prep_meal', mealType: 'home_cooked' }, ctx).actionLog).toMatchObject({ key: 'action.error.noFreshFood' });
      expect(handlePrepMealAction(noFood, { type: 'prep_meal', mealType: 'microwave' }, ctx).actionLog).toMatchObject({ key: 'action.error.noFreshFood' });
      expect(handlePrepMealAction(noFood, { type: 'prep_meal', mealType: 'cold_meal' }, ctx).actionLog).toMatchObject({ key: 'action.error.noFreshFood' });
      expect(handlePrepMealAction(noFood, { type: 'prep_meal', mealType: 'canned' }, ctx).actionLog).toMatchObject({ key: 'action.error.noCannedFood' });
      expect(handlePrepMealAction(noFood, { type: 'prep_meal', mealType: 'fast_food' }, ctx).actionLog).toMatchObject({ key: 'action.error.noFastFood' });

      const hasFoodNoAppliances = createTestPlayer({ inventory: { ...baseInv, freshFoodUnits: 2, appliances: [] } }, ctx.campaign);
      expect(handlePrepMealAction(hasFoodNoAppliances, { type: 'prep_meal', mealType: 'home_cooked' }, ctx).actionLog).toMatchObject({ key: 'action.error.needStove' });
      expect(handlePrepMealAction(hasFoodNoAppliances, { type: 'prep_meal', mealType: 'microwave' }, ctx).actionLog).toMatchObject({ key: 'action.error.needMicrowave' });

      const exhaustedWithStove = createTestPlayer(
        {
          physicalCondition: 1.0,
          physicalConditionMax: 10,
          inventory: { ...baseInv, freshFoodUnits: 2, appliances: [{ id: 'stove', purchasePrice: 300, purchaseSource: 'socket_city' }] },
        },
        ctx.campaign
      );
      expect(handlePrepMealAction(exhaustedWithStove, { type: 'prep_meal', mealType: 'home_cooked' }, ctx).actionLog).toMatchObject({ key: 'action.error.tooExhaustedToCook' });

      const noTimeWithStove = createTestPlayer(
        {
          hoursRemaining: 1,
          physicalCondition: 5,
          physicalConditionMax: 10,
          inventory: { ...baseInv, freshFoodUnits: 2, appliances: [{ id: 'stove', purchasePrice: 300, purchaseSource: 'socket_city' }] },
        },
        ctx.campaign
      );
      expect(handlePrepMealAction(noTimeWithStove, { type: 'prep_meal', mealType: 'home_cooked' }, ctx).actionLog).toMatchObject({ key: 'action.error.notEnoughTimeCook' });
    });

    it('cooks home_cooked, heats microwave, eats canned, and eats fast_food correctly', () => {
      const ctx = makeAdvancedContext();
      const baseInv = createTestPlayer({}, ctx.campaign).inventory;
      const cookPlayer = createTestPlayer(
        {
          hoursRemaining: 20,
          mess: 2,
          physicalCondition: 5,
          physicalConditionMax: 10,
          mentalCondition: 5,
          mentalConditionMax: 10,
          social: 2,
          inventory: {
            ...baseInv,
            freshFoodUnits: 3,
            cannedFoodUnits: 2,
            fastFoodItems: [{ itemId: 'burger', happinessBonus: 0 }],
            appliances: [
              { id: 'stove', purchasePrice: 300, purchaseSource: 'socket_city' },
              { id: 'microwave', purchasePrice: 200, purchaseSource: 'socket_city' },
            ],
          },
        },
        ctx.campaign
      );

      // Home-cooked (with microwave): 1.5h, +1.5 net phys, +2 mental, +1 mess
      const homeRes = handlePrepMealAction(cookPlayer, { type: 'prep_meal', mealType: 'home_cooked' }, ctx);
      expect(homeRes.actionLog).toMatchObject({ key: 'action.cook.home_cooked', params: { time: 1.5, physGain: 1.5, mentalGain: 2.0, mess: 1 } });
      expect(homeRes.nextPlayer.hoursRemaining).toBe(18.5);
      expect(homeRes.nextPlayer.inventory.freshFoodUnits).toBe(2);
      expect(homeRes.nextPlayer.physicalCondition).toBe(6.5);
      expect(homeRes.nextPlayer.mentalCondition).toBe(7);
      expect(homeRes.nextPlayer.mess).toBe(3);
      expect(homeRes.nextPlayer.nutritionTier).toBe('home_cooked');

      // Microwave meal: 1.0h, +0.5 phys, +1 mental, +1 mess
      const microRes = handlePrepMealAction(homeRes.nextPlayer, { type: 'prep_meal', mealType: 'microwave' }, ctx);
      expect(microRes.actionLog).toMatchObject({ key: 'action.cook.microwave', params: { time: 1.0, physGain: 0.5, mentalGain: 1.0, mess: 1 } });
      expect(microRes.nextPlayer.inventory.freshFoodUnits).toBe(1);
      expect(microRes.nextPlayer.physicalCondition).toBe(7);
      expect(microRes.nextPlayer.mentalCondition).toBe(8);
      expect(microRes.nextPlayer.mess).toBe(4);

      // Canned meal (with microwave): 0.5h, 0 mess, -1 mental, -1 max physical
      const cannedRes = handlePrepMealAction(microRes.nextPlayer, { type: 'prep_meal', mealType: 'canned' }, ctx);
      expect(cannedRes.actionLog).toMatchObject({ key: 'action.cook.canned', params: { time: 0.5 } });
      expect(cannedRes.nextPlayer.inventory.cannedFoodUnits).toBe(1);
      expect(cannedRes.nextPlayer.mess).toBe(4);
      expect(cannedRes.nextPlayer.mentalCondition).toBe(7);
      expect(cannedRes.nextPlayer.physicalConditionMax).toBe(9);

      // Fast food meal: 0h, +1 mental, +1 social
      const fastRes = handlePrepMealAction(cannedRes.nextPlayer, { type: 'prep_meal', mealType: 'fast_food' }, ctx);
      expect(fastRes.actionLog).toMatchObject({ key: 'action.cook.fast_food', params: { item: 'Burger' } });
      expect(fastRes.nextPlayer.inventory.fastFoodItems).toHaveLength(0);
      expect(fastRes.nextPlayer.mentalCondition).toBe(8);
      expect(fastRes.nextPlayer.social).toBe(3);
    });
  });
});
