import { createTestGameState } from './testFactories';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { Random } from '../utils/rng';
import { gameReducer, type ReducerContext } from './gameReducer';
import { type PlayerState, type GameRules } from './gameState';
import type { CampaignBundle } from './dataLoader';
import { getPawnShopWeeklyStock, getPawnStockSlotKey, getShopSeed, isBrokenStock } from './shopStock';

describe('gameReducer', () => {
  let player: PlayerState;
  let context: ReducerContext;
  let mockCampaign: CampaignBundle;

  beforeEach(() => {
    // Lock random for predictable outcomes where needed (e.g., job application chance, loan risk)
    vi.spyOn(Math, 'random').mockReturnValue(0.99);

    mockCampaign = {
      jobs: [
        { id: 'burger_cook', title: 'Burger Cook', baseWage: 5, requirements: { experience: 0, dependability: 0, degrees: [], uniform: 'casual' }, locationId: 'monolith', perks: [], tags: ['always_hiring'] },
        { id: 'office_clerk', title: 'Office Clerk', baseWage: 12, requirements: { experience: 10, dependability: 50, degrees: [] }, locationId: 'office' }
      ],
      items: [
        { id: 'newspaper', name: 'Newspaper', basePrice: 1, category: 'item' },
        { id: 'bicycle', name: 'Bicycle', basePrice: 100, category: 'vehicle' },
        { id: 'refrigerator', name: 'Refrigerator', basePrice: 400, category: 'appliance', tags: ['refrigerator'] }
      ],
      education: [
        { id: 'business_admin', name: 'Business Admin', baseTuitionFee: 500, lessonsRequired: 10, prerequisites: [] }
      ],
      housing: [
        { id: 'low_cost', name: 'Low Cost Housing', baseRent: 300, upkeepCost: 0 },
        { id: 'security', name: 'Security Apartments', baseRent: 800, upkeepCost: 0 }
      ],
      messages: {
        job_apply_success: 'You got the job as {title}!'
      },
      config: {
        name: 'test',
        startingMoney: 200,
        timeRules: { hoursPerTurn: 60, workSessionCost: 6, studySessionCost: 6, jobApplicationCost: 4, relaxCost: 6, newspaperCost: 1, starvationPenalty: 20, doctorPenalty: 10, buildingEntryCost: 2, loanCost: 2, brokerCost: 2 }
      },
      map: { nodes: [] },
      buildings: []
    } as unknown as CampaignBundle;

    const state = createTestGameState(mockCampaign, [{ name: 'TestPlayer', isAi: false, goals: { wealth: 50, happiness: 50, education: 50, career: 50 } }], 'low_cost');
    player = state.players[0];
    
    context = {
      campaign: mockCampaign,
      rules: { classicStockMarket: true } as GameRules,
      turn: 1,
      economicIndex: 0,
      rng: new Random(1),
      state
    };
  });

  const getLogKey = (log?: any) => Array.isArray(log) ? log[0]?.key : log?.key;

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('apply action', () => {
    it('applies for an auto-success job (burger_cook)', () => {
      player.hoursRemaining = 40;
      const result = gameReducer(player, { type: 'apply', jobId: 'burger_cook' }, context);
      expect(result.updatedPlayer.currentJobId).toBe('burger_cook');
      expect(result.updatedPlayer.currentWage).toBe(5);
      expect(result.updatedPlayer.hoursRemaining).toBe(40 - 4); // COST_JOB_APPLICATION is 4
      expect(getLogKey(result.actionLog)).toBe('action.job.gotJob');
    });

    it('fails to apply if not enough time', () => {
      player.hoursRemaining = 2; // Needs 4
      const result = gameReducer(player, { type: 'apply', jobId: 'burger_cook' }, context);
      expect(result.updatedPlayer.currentJobId).toBeNull();
      expect(result.updatedPlayer.hoursRemaining).toBe(2);
      expect(getLogKey(result.actionLog)).toBe('action.error.notEnoughTimeInterview');
    });
  });

  describe('work action', () => {
    it('works a shift successfully', () => {
      player.currentJobId = 'burger_cook';
      player.currentWage = 5;
      player.hoursRemaining = 20;
      player.money = 500;
      const result = gameReducer(player, { type: 'work', jobId: 'burger_cook' }, context);
      expect(result.updatedPlayer.hoursRemaining).toBe(20 - 6); // COST_WORK_SESSION is 6
      expect(result.updatedPlayer.money).toBe(500 + (5 * 8)); // 500 initial + 40
      expect(getLogKey(result.actionLog)).toBe('action.job.worked');
    });
  });

  describe('buy action', () => {
    it('buys a newspaper', () => {
      player.money = 500;
      player.hoursRemaining = 10;
      const result = gameReducer(player, { type: 'buy', itemId: 'newspaper' }, context);
      expect(result.updatedPlayer.money).toBe(499);
      expect(result.updatedPlayer.hoursRemaining).toBe(9);
      expect(getLogKey(result.actionLog)).toBe('action.buy');
    });

    it('fails to buy newspaper if broke', () => {
      player.money = 0;
      player.hoursRemaining = 10;
      const result = gameReducer(player, { type: 'buy', itemId: 'newspaper' }, context);
      expect(result.updatedPlayer.money).toBe(0);
      expect(result.updatedPlayer.hoursRemaining).toBe(10);
      expect(getLogKey(result.actionLog)).toBe('action.error.notEnoughMoney');
    });

    it('buys a general item at 0 hours remaining (zero-cost action)', () => {
      player.money = 500;
      player.hoursRemaining = 0;
      const result = gameReducer(player, { type: 'buy', itemId: 'refrigerator' }, context);
      expect(result.updatedPlayer.money).toBe(100); // 500 - 400
      expect(result.updatedPlayer.hoursRemaining).toBe(0);
      expect(getLogKey(result.actionLog)).toBe('action.buy');
    });

    it('fails to buy newspaper if 0 hours remaining (costs time)', () => {
      player.money = 500;
      player.hoursRemaining = 0;
      const result = gameReducer(player, { type: 'buy', itemId: 'newspaper' }, context);
      expect(result.updatedPlayer.money).toBe(500);
      expect(result.updatedPlayer.hoursRemaining).toBe(0);
      expect(getLogKey(result.actionLog)).toBe('action.error.notEnoughTimeBuy');
    });
  });

  describe('relax action', () => {
    it('consumes relaxCost hours and adds relaxGain (3) to relaxation', () => {
      player.hoursRemaining = 10;
      const result = gameReducer(player, { type: 'relax' }, context);
      expect(result.updatedPlayer.hoursRemaining).toBe(4);
      expect(result.updatedPlayer.relaxation).toBe(28); // 25 (starting) + 3 (gain)
    });

    it('consumes remaining hours if less than relaxCost but still grants full gain', () => {
      player.hoursRemaining = 3;
      context.rules.allowPartialHours = true;
      const result = gameReducer(player, { type: 'relax' }, context);
      expect(result.updatedPlayer.hoursRemaining).toBe(0);
      expect(result.updatedPlayer.relaxation).toBe(28); // 25 (starting) + 3 (gain)
    });
  });

  describe('bank_transaction action', () => {
    it('deposits money successfully', () => {
      player.money = 100;
      player.bankSavings = 0;
      const result = gameReducer(player, { type: 'bank_transaction', amount: 50 }, context);
      expect(result.updatedPlayer.money).toBe(50);
      expect(result.updatedPlayer.bankSavings).toBe(50);
    });

    it('withdraws money successfully', () => {
      player.money = 100;
      player.bankSavings = 100;
      const result = gameReducer(player, { type: 'bank_transaction', amount: -50 }, context);
      expect(result.updatedPlayer.money).toBe(150);
      expect(result.updatedPlayer.bankSavings).toBe(50);
    });

    it('fails if trying to deposit more than owned', () => {
      player.money = 10;
      const result = gameReducer(player, { type: 'bank_transaction', amount: 50 }, context);
      expect(result.updatedPlayer.money).toBe(10);
      expect(getLogKey(result.actionLog)).toBe('action.error.notEnoughMoneyDeposit');
    });
  });

  describe('stock actions', () => {
    it('buys tbills', () => {
      player.money = 200;
      const result = gameReducer(player, { type: 'buy_stock', stockId: 'tbills', quantity: 2 }, context);
      expect(result.updatedPlayer.money).toBe(100);
      expect(result.updatedPlayer.inventory.stocks.tBills).toBe(2);
    });

    it('sells tbills', () => {
      player.money = 0;
      player.inventory.stocks.tBills = 5;
      const result = gameReducer(player, { type: 'sell_stock', stockId: 'tbills', quantity: 3 }, context);
      expect(result.updatedPlayer.inventory.stocks.tBills).toBe(2);
      expect(result.updatedPlayer.money).toBe(150);
    });
  });

  describe('loan actions', () => {
    it('takes a loan successfully', () => {
      player.money = 0;
      player.bankSavings = 0;
      player.currentWage = 20; // Good liquidity
      player.currentJobId = 'office_clerk';
      player.hoursRemaining = 40;
      const result = gameReducer(player, { type: 'take_loan' }, context);
      expect(result.updatedPlayer.money).toBeGreaterThan(0);
      expect(result.updatedPlayer.loanDebt).toBeGreaterThan(0);
      expect(result.updatedPlayer.hoursRemaining).toBe(38); // 2 hours spent
      expect(result.updatedPlayer.loanPaymentDeadline).toBe(4); // Week 4
    });

    it('pays off a loan partially', () => {
      player.money = 100;
      player.loanDebt = 200;
      const result = gameReducer(player, { type: 'pay_loan' }, context);
      expect(result.updatedPlayer.money).toBe(50);
      expect(result.updatedPlayer.loanDebt).toBe(155); // 45 principal, 5 interest
      expect(getLogKey(result.actionLog)).toBe('action.loan.paidInstallment');
    });

    it('pays off a loan completely', () => {
      player.money = 100;
      player.loanDebt = 40;
      const result = gameReducer(player, { type: 'pay_loan' }, context);
      expect(result.updatedPlayer.money).toBe(60);
      expect(result.updatedPlayer.loanDebt).toBe(0);
      expect(getLogKey(result.actionLog)).toBe('action.loan.paidOff');
    });
  });

  describe('rent and housing actions', () => {
    it('pays rent and extends rentPaidUntilWeek by 4', () => {
      player.money = 500;
      player.rentPaidUntilWeek = 1;
      player.currentRentPrice = 300;
      context.turn = 1;
      const result = gameReducer(player, { type: 'rent_transaction' }, context);
      expect(result.updatedPlayer.money).toBe(200);
      expect(result.updatedPlayer.rentPaidUntilWeek).toBe(5);
      expect(result.updatedPlayer.turnFlags.rentPaidThisTurn).toBe(true);
    });

    it('moves apartment successfully', () => {
      player.money = 1000;
      const result = gameReducer(player, { type: 'move_apartment', housingId: 'security' }, context);
      expect(result.updatedPlayer.money).toBe(200);
      expect(result.updatedPlayer.currentHousingId).toBe('security');
      expect(result.updatedPlayer.currentRentPrice).toBe(800);
      expect(result.updatedPlayer.rentPaidUntilWeek).toBe(context.turn + 4);
    });

    it('asks for rent extension successfully on first try', () => {
      player.rentPaidUntilWeek = 1;
      player.rentExtensionsReceived = 0;
      const result = gameReducer(player, { type: 'ask_rent_extension' }, context);
      expect(result.updatedPlayer.rentExtensionActive).toBe(true);
      expect(result.updatedPlayer.rentExtensionsReceived).toBe(1);
    });
  });

  describe('pawn actions', () => {
    it('pawns an item', () => {
      const fridge = { id: 'refrigerator', purchasePrice: 400, purchaseSource: 'socket_city' as const };
      player.inventory.appliances = [fridge];
      player.money = 0;
      
      const result = gameReducer(player, { type: 'pawn_item', item: fridge }, context);
      expect(result.updatedPlayer.inventory.appliances.length).toBe(0);
      expect(result.updatedPlayer.inventory.pawnedItems!.length).toBe(1);
      expect(result.updatedPlayer.money).toBe(200);
    });

    it('redeems a pawned item preserving its original purchaseSource', () => {
      const pawnedItem = { itemId: 'refrigerator', originalPrice: 400, redeemCost: 200, weekPawned: 1, ownerId: player.id, purchaseSource: 'socket_city' as const };
      player.inventory.pawnedItems = [pawnedItem];
      player.inventory.appliances = [];
      player.money = 500;

      const result = gameReducer(player, { type: 'redeem_item', item: pawnedItem }, context);
      expect(result.updatedPlayer.money).toBe(300);
      expect(result.updatedPlayer.inventory.pawnedItems.length).toBe(0);
      expect(result.updatedPlayer.inventory.appliances.length).toBe(1);
      expect(result.updatedPlayer.inventory.appliances[0].id).toBe('refrigerator');
      expect(result.updatedPlayer.inventory.appliances[0].purchaseSource).toBe('socket_city');
    });

    it('buys a second-hand pawned item from pawnShopItemsForSale and flags purchaseSource as pawnshop', () => {
      const forSaleItem = { itemId: 'color_tv', originalPrice: 500, redeemCost: 250, weekPawned: 1, ownerId: 'other_player', purchaseSource: 'socket_city' as const };
      context.state.pawnShopItemsForSale = [forSaleItem];
      player.inventory.appliances = [];
      player.money = 300;

      const result = gameReducer(player, { type: 'buy_pawn_item', item: forSaleItem }, context);
      expect(result.updatedPlayer.money).toBe(50);
      expect(result.updatedPlayer.inventory.appliances.length).toBe(1);
      expect(result.updatedPlayer.inventory.appliances[0].id).toBe('color_tv');
      expect(result.updatedPlayer.inventory.appliances[0].purchaseSource).toBe('pawnshop');
      expect(result.updatedPawnShopItemsForSale?.length).toBe(0);
    });

    it('tracks purchased display slotKey in turnFlags only on success and blocks duplicate purchases', () => {
      const mockItems = mockCampaign.items;
      mockItems.push({ id: 'microwave', name: 'Microwave', basePrice: 200, category: 'appliance' } as any);
      const seed = getShopSeed(context.state);
      while (!getPawnShopWeeklyStock(mockCampaign, context.turn, player.id, seed).some(isBrokenStock)) context.turn++;
      const displayed = getPawnShopWeeklyStock(mockCampaign, context.turn, player.id, seed)[0];
      const slotKey = getPawnStockSlotKey(displayed, 0);
      const buy = { type: 'buy_pawn_item' as const, item: { itemId: displayed.id }, slotKey };
      expect(displayed).toMatchObject({ id: 'microwave', basePrice: 60 });
      player.inventory.appliances = [];

      // Failed purchase (insufficient funds) must NOT mark slot sold out
      player.money = 10;
      const failed = gameReducer(player, buy, context);
      expect(getLogKey(failed.actionLog)).toBe('action.error.notEnoughMoneyBuyPawn');
      expect(failed.updatedPlayer.turnFlags.purchasedPawnStockKeys).toBeUndefined();

      // Successful purchase records slotKey
      player.money = 100;
      const bought = gameReducer(player, buy, context);
      expect(bought.updatedPlayer.money).toBe(40);
      expect(bought.updatedPlayer.turnFlags.purchasedPawnStockKeys).toEqual([slotKey]);

      // Repeat purchase of same slotKey is blocked
      const repeat = gameReducer(bought.updatedPlayer, buy, context);
      expect(getLogKey(repeat.actionLog)).toBe('action.error.itemSoldOut');
      expect(repeat.updatedPlayer.money).toBe(40);
    });

    it('prevents pawning if pawn shop is full (6 items)', () => {
      const itemToPawn = { id: 'microwave', purchasePrice: 300, purchaseSource: 'socket_city' as const };
      player.inventory.appliances = [itemToPawn];
      context.state.pawnShopItemsForSale = Array(6).fill(null).map((_, i) => ({
        itemId: `item_${i}`, originalPrice: 100, redeemCost: 50, weekPawned: 1, ownerId: 'p2'
      }));

      const result = gameReducer(player, { type: 'pawn_item', item: itemToPawn }, context);
      expect(getLogKey(result.actionLog)).toBe('action.error.pawnShopFull');
      expect(result.updatedPlayer.inventory.appliances.length).toBe(1);
    });

    it('prevents pawning duplicate item types already in pawn shop', () => {
      const itemToPawn = { id: 'refrigerator', purchasePrice: 400, purchaseSource: 'socket_city' as const };
      player.inventory.appliances = [itemToPawn];
      context.state.pawnShopItemsForSale = [{
        itemId: 'refrigerator', originalPrice: 400, redeemCost: 200, weekPawned: 1, ownerId: 'p2'
      }];

      const result = gameReducer(player, { type: 'pawn_item', item: itemToPawn }, context);
      expect(getLogKey(result.actionLog)).toBe('action.error.pawnShopHasDuplicate');
      expect(result.updatedPlayer.inventory.appliances.length).toBe(1);
    });
  });

  describe('divisible and atomic actions', () => {
    it('prorates relax gains and stamina when proportionalDivisibleActions is enabled and hours are partial', () => {
      const advContext = {
        ...context,
        rules: {
          ...context.rules,
          usePhysicalMentalConditions: true,
          proportionalDivisibleActions: true,
          conditionResolution: 0.5,
          trackMess: true
        }
      };

      const testPlayer = {
        ...player,
        hoursRemaining: 3, // 3 hours out of 6 (ratio = 0.5)
        physicalCondition: 20,
        mentalCondition: 20,
        physicalConditionMax: 50,
        mentalConditionMax: 50,
        mess: 5,
        inventory: { ...player.inventory, freshFoodUnits: 2 }
      };

      const result = gameReducer(testPlayer, { type: 'relax' }, advContext);
      expect(result.updatedPlayer.hoursRemaining).toBe(0);
      expect(result.updatedPlayer.physicalCondition).toBeGreaterThan(20);
      expect(result.updatedPlayer.mentalCondition).toBeGreaterThan(20);
      expect(getLogKey(result.actionLog)).toBe('action.relax');
    });

    it('prorates clean mess reduction and stamina cost with partial hours', () => {
      const advContext = {
        ...context,
        rules: {
          ...context.rules,
          usePhysicalMentalConditions: true,
          proportionalDivisibleActions: true,
          conditionResolution: 0.5,
          trackMess: true
        }
      };

      const testPlayer = {
        ...player,
        hoursRemaining: 1.5, // 1.5 hours out of 3 (ratio = 0.5)
        physicalCondition: 20,
        physicalConditionMax: 50,
        mess: 15
      };

      const result = gameReducer(testPlayer, { type: 'clean' }, advContext);
      expect(result.updatedPlayer.hoursRemaining).toBe(0);
      expect(result.updatedPlayer.mess).toBeLessThan(15);
      expect(result.updatedPlayer.physicalCondition).toBeLessThan(20);
      expect(getLogKey(result.actionLog)).toBe('action.clean');
    });

    it('rejects atomic actions when hours are insufficient regardless of allowPartialHours', () => {
      const advContext = {
        ...context,
        rules: {
          ...context.rules,
          allowPartialHours: true,
          usePhysicalMentalConditions: true
        }
      };

      // Socialize requires 6 hours
      const lowHourPlayer = { ...player, hoursRemaining: 3, mess: 0, physicalCondition: 30 };
      const socialRes = gameReducer(lowHourPlayer, { type: 'socialize_guests' }, advContext);
      expect(getLogKey(socialRes.actionLog)).toBe('action.error.notEnoughTimeSocialize');

      // Cleaning service requires 1 hour
      const zeroHourPlayer = { ...player, hoursRemaining: 0, money: 500, mess: 10 };
      const cleanServiceRes = gameReducer(zeroHourPlayer, { type: 'call_cleaning_service' }, advContext);
      expect(getLogKey(cleanServiceRes.actionLog)).toBe('action.error.notEnoughTimeClean');

      // Loan requires 2 hours
      const oneHourPlayer = { ...player, hoursRemaining: 1, money: 500, currentWage: 10 };
      const loanRes = gameReducer(oneHourPlayer, { type: 'take_loan' }, advContext);
      expect(getLogKey(loanRes.actionLog)).toBe('action.error.notEnoughTimeLoan');

      // Broker requires 2 hours
      const brokerRes = gameReducer(oneHourPlayer, { type: 'open_broker' }, advContext);
      expect(getLogKey(brokerRes.actionLog)).toBe('action.error.notEnoughTimeBroker');
    });
  });

  describe('education actions', () => {
    it('enrolls in a degree successfully', () => {
      player.money = 1000;
      player.hoursRemaining = 20;
      const result = gameReducer(player, { type: 'enroll', degreeId: 'business_admin' }, context);
      expect(result.updatedPlayer.money).toBe(500); // 1000 - 500 tuition
      expect(result.updatedPlayer.enrolledClasses['business_admin']).toBe(0);
      expect(getLogKey(result.actionLog)).toBe('action.education.enrolled');
    });

    it('studies an enrolled class successfully', () => {
      player.hoursRemaining = 20;
      player.enrolledClasses['business_admin'] = 0;
      const result = gameReducer(player, { type: 'study', degreeId: 'business_admin' }, context);
      expect(result.updatedPlayer.hoursRemaining).toBe(14); // 20 - 6 study session cost
      expect(result.updatedPlayer.enrolledClasses['business_admin']).toBe(1);
    });
  });

  describe('clothes actions', () => {
    it('changes clothes successfully when allowed', () => {
      player.inventory.businessClothesWeeks = 10;
      const result = gameReducer(player, { type: 'change_clothes', clothes: 'business' }, {
        ...context,
        rules: { ...context.rules, clothesSwitching: 'anywhere' }
      });
      expect(result.updatedPlayer.inventory.selectedClothes).toBe('business');
    });

    it('rejects changing clothes when autoEquipBestClothes is active', () => {
      player.inventory.businessClothesWeeks = 10;
      const result = gameReducer(player, { type: 'change_clothes', clothes: 'business' }, {
        ...context,
        rules: { ...context.rules, autoEquipBestClothes: true }
      });
      expect(getLogKey(result.actionLog)).toBe('action.clothes.autoEquipActive');
      expect(result.updatedPlayer.inventory.selectedClothes).not.toBe('business');
    });

    it('rejects changing to unowned clothes', () => {
      player.inventory.businessClothesWeeks = 0;
      const result = gameReducer(player, { type: 'change_clothes', clothes: 'business' }, {
        ...context,
        rules: { ...context.rules, clothesSwitching: 'anywhere' }
      });
      expect(getLogKey(result.actionLog)).toBe('action.clothes.notOwned');
      expect(result.updatedPlayer.inventory.selectedClothes).not.toBe('business');
    });

    it('enforces homeOrStore policy: rejects on street, allows at home and clothing store', () => {
      const homeNode = { id: 'node_home', buildingId: 'home' };
      const storeNode = { id: 'node_qt', buildingId: 'qt_clothing' };
      const streetNode = { id: 'node_street', buildingId: undefined };
      const testContext = {
        ...context,
        campaign: {
          ...context.campaign,
          map: { width: 10, height: 10, nodes: [homeNode, storeNode, streetNode] } as any
        },
        rules: { ...context.rules, clothesSwitching: 'homeOrStore' as const, autoEquipBestClothes: false }
      } as ReducerContext;

      player.inventory.businessClothesWeeks = 5;

      // 1. On street -> Rejected
      player.position = 'node_street';
      const streetRes = gameReducer(player, { type: 'change_clothes', clothes: 'business' }, testContext);
      expect(getLogKey(streetRes.actionLog)).toBe('action.clothes.homeOrStoreOnly');
      expect(streetRes.updatedPlayer.inventory.selectedClothes).not.toBe('business');

      // 2. At Home -> Allowed
      player.position = 'node_home';
      const homeRes = gameReducer(player, { type: 'change_clothes', clothes: 'business' }, testContext);
      expect(getLogKey(homeRes.actionLog)).toBe('action.clothes.changed');
      expect(homeRes.updatedPlayer.inventory.selectedClothes).toBe('business');

      // 3. At Clothing Store -> Allowed
      player.position = 'node_qt';
      const storeRes = gameReducer(player, { type: 'change_clothes', clothes: 'business' }, testContext);
      expect(getLogKey(storeRes.actionLog)).toBe('action.clothes.changed');
      expect(storeRes.updatedPlayer.inventory.selectedClothes).toBe('business');
    });

    it('enforces homeOnly policy: rejects at clothing store, allows at home', () => {
      const homeNode = { id: 'node_home', buildingId: 'home' };
      const storeNode = { id: 'node_qt', buildingId: 'qt_clothing' };
      const testContext = {
        ...context,
        campaign: {
          ...context.campaign,
          map: { width: 10, height: 10, nodes: [homeNode, storeNode] } as any
        },
        rules: { ...context.rules, clothesSwitching: 'homeOnly' as const, autoEquipBestClothes: false }
      } as ReducerContext;

      player.inventory.businessClothesWeeks = 5;

      // At Clothing Store -> Rejected under homeOnly
      player.position = 'node_qt';
      const storeRes = gameReducer(player, { type: 'change_clothes', clothes: 'business' }, testContext);
      expect(getLogKey(storeRes.actionLog)).toBe('action.clothes.homeOnly');

      // At Home -> Allowed
      player.position = 'node_home';
      const homeRes = gameReducer(player, { type: 'change_clothes', clothes: 'business' }, testContext);
      expect(getLogKey(homeRes.actionLog)).toBe('action.clothes.changed');
      expect(homeRes.updatedPlayer.inventory.selectedClothes).toBe('business');
    });

    it('marks switched clothes as worn when changed after hours were spent this turn', () => {
      player.inventory.businessClothesWeeks = 5;
      player.hoursRemaining = 50; // 10 hours spent out of 60
      player.turnFlags.clothesWornThisTurn = [];

      const result = gameReducer(player, { type: 'change_clothes', clothes: 'business' }, {
        ...context,
        rules: { ...context.rules, clothesSwitching: 'anywhere' }
      });

      expect(result.updatedPlayer.inventory.selectedClothes).toBe('business');
      expect(result.updatedPlayer.turnFlags.clothesWornThisTurn).toContain('business');
    });
  });
});

