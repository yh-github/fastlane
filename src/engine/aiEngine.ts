import type { GameState, PlayerState, WeekendCard } from './gameState';
import type { CampaignBundle } from './dataLoader';
import { getStoreForItem, getCampaignShopItemIds } from './dataLoader';
import type { GameAction } from './gameReducer';
import { calcItemPrice } from './economyEngine';
import { calcCareerProgress } from './statMath';

function getBuildingNodeByArchetype(campaign: CampaignBundle, archetype: string): string | null {
  const building = campaign.buildings.find(b => b.archetype === archetype);
  if (!building) return null;
  return campaign.map.nodes.find(n => n.buildingId === building.id)?.id || null;
}

function getBuildingNodeById(campaign: CampaignBundle, buildingId: string): string | null {
  return campaign.map.nodes.find(n => n.buildingId === buildingId)?.id || null;
}

export type GoapState = {
  nodeId: string;
  hours: number;
  money: number;
  food: number;
  clothes: number;
  hasFastFood: boolean;
  hasFridge: boolean;
  rentPaid: boolean;
  jobId: string | null;
  exp: number;
  dep: number;
  happiness: number;
  degrees: string[];
  rejectedJobs: string[];
  enrolledClasses: Record<string, number>;
  week: number;
  rentPrice: number;
  relaxation: number;
};

function extractState(player: PlayerState, turn: number): GoapState {
  const clothesWeeks = player.inventory.casualClothesWeeks + player.inventory.dressClothesWeeks + player.inventory.businessClothesWeeks;
  
  return {
    nodeId: player.position,
    hours: player.hoursRemaining,
    money: player.money,
    food: player.inventory.freshFoodUnits,
    hasFastFood: (player.inventory.fastFoodItems?.length ?? 0) > 0,
    hasFridge: (player.inventory.appliances?.some(a => a.id === 'refrigerator' && !a.isBroken) ?? false),
    clothes: clothesWeeks,
    rentPaid: player.rentPaidUntilWeek > turn + 1,
    jobId: player.currentJobId || null,
    exp: player.experience || 0,
    dep: player.dependability || 0,
    happiness: player.happiness || 0,
    degrees: [...(player.degrees || [])],
    rejectedJobs: [...(player.turnFlags?.jobsRejectedThisTurn || [])],
    enrolledClasses: { ...(player.enrolledClasses || {}) },
    week: turn,
    rentPrice: player.currentRentPrice || 150,
    relaxation: player.relaxation || 0
  };
}

interface GoapAction {
  name: string;
  cost: number;
  precondition: (state: GoapState) => boolean;
  effect: (state: GoapState) => GoapState;
  createGameAction: (state: GoapState, campaign: CampaignBundle) => GameAction | null;
}

function buildActions(campaign: CampaignBundle, economicIndex: number): GoapAction[] {
  const actions: GoapAction[] = [];
  const shopItemIds = getCampaignShopItemIds(campaign);
  const availableItems = shopItemIds ? campaign.items.filter(i => shopItemIds.has(i.id)) : campaign.items;
  // Setup Move Actions for EVERY node in the map
  campaign.map.nodes.forEach(node => {
    actions.push({
      name: `MoveTo_${node.id}`,
      cost: 2,
      precondition: (s) => s.nodeId !== node.id && s.hours >= 2,
      effect: (s) => ({ ...s, nodeId: node.id, hours: s.hours - 2 }),
      createGameAction: () => ({ type: 'move', nodeId: node.id })
    });
  });

  // Action: Buy Food (for each item)
  const allFoodItems = availableItems.filter(i => i.category === 'food');
  allFoodItems.forEach(item => {
    const storeNode = getBuildingNodeById(campaign, getStoreForItem(campaign, item.id) || '');
    const adjustedPrice = calcItemPrice(item, economicIndex);
    actions.push({
      name: `BuyFood_${item.id}`,
      cost: 0,
      precondition: (s) => s.nodeId === storeNode && s.money >= adjustedPrice,
      effect: (s) => ({
        ...s,
        money: s.money - adjustedPrice,
        food: item.subcategory === 'fast_food' ? s.food : s.food + (item.units || 1),
        hasFastFood: item.subcategory === 'fast_food' ? true : s.hasFastFood
      }),
      createGameAction: () => ({ type: 'buy', itemId: item.id })
    });
  });

  // Action: Buy Fridge
  const fridgeItem = campaign.items.find(i => i.id === 'refrigerator' && i.store === 'socket_city') || campaign.items.find(i => i.id === 'refrigerator');
  if (fridgeItem) {
    const storeNode = getBuildingNodeById(campaign, getStoreForItem(campaign, fridgeItem.id) || '');
    const adjustedPrice = calcItemPrice(fridgeItem, economicIndex);
    actions.push({
      name: 'BuyFridge',
      cost: 0,
      precondition: (s) => s.nodeId === storeNode && s.money >= adjustedPrice && !s.hasFridge,
      effect: (s) => ({ ...s, money: s.money - adjustedPrice, hasFridge: true }),
      createGameAction: () => ({ type: 'buy', itemId: fridgeItem.id })
    });
  }

  // Action: Pay Rent
  const rentNode = getBuildingNodeByArchetype(campaign, 'housing');
  actions.push({
    name: 'PayRent',
    cost: 1,
    precondition: (s) => s.nodeId === rentNode && !s.rentPaid && s.money >= s.rentPrice,
    effect: (s) => ({ ...s, rentPaid: true, money: s.money - s.rentPrice }),
    createGameAction: (s) => ({ type: 'rent_transaction', amount: s.rentPrice })
  });

  // Action: Buy Clothes (for each item)
  const clothesItems = availableItems.filter(i => i.category === 'clothes');
  clothesItems.forEach(item => {
    const storeNode = getBuildingNodeById(campaign, getStoreForItem(campaign, item.id) || '');
    const cost = calcItemPrice(item, economicIndex);
    actions.push({
      name: `BuyClothes_${item.id}`,
      cost: 0,
      precondition: (s) => s.nodeId === storeNode && s.money >= cost,
      effect: (s) => ({ ...s, money: s.money - cost, clothes: Math.max(s.clothes, 0) + 11 }),
      createGameAction: () => ({ type: 'buy', itemId: item.id })
    });
  });

  // Action: Work
  campaign.jobs.forEach(job => {
    const bId = getBuildingNodeById(campaign, job.locationId);
    actions.push({
      name: `Work_${job.id}`,
      cost: 6,
      precondition: (s) => s.nodeId === bId && s.hours >= 6 && s.jobId === job.id && s.clothes > 0,
      effect: (s) => ({ ...s, money: s.money + (job.baseWage * 6), hours: s.hours - 6, exp: s.exp + 1, dep: s.dep + 1, clothes: s.clothes - 1 }), // Approximate clothes wear
      createGameAction: () => ({ type: 'work', jobId: job.id })
    });
  });

  // Action: Apply Job
  const empNode = getBuildingNodeByArchetype(campaign, 'employment');
  campaign.jobs.forEach(job => {
      actions.push({
        name: `Apply_${job.id}`,
        cost: 4,
        precondition: (s) => {
          const depMet = s.dep >= job.requirements.dependability;
          return s.nodeId === empNode && s.hours >= 4 && s.exp >= job.requirements.experience && depMet && job.requirements.degrees.every(d => s.degrees.includes(d)) && s.jobId !== job.id && !s.rejectedJobs.includes(job.id);
        },
        effect: (s) => ({ ...s, hours: s.hours - 4, jobId: job.id, rejectedJobs: [...s.rejectedJobs, job.id] }), // Mark as rejected in state just in case it plans it again
        createGameAction: (_s) => ({ type: 'apply', jobId: job.id })
      });
    });
  // Action: Enroll and Study
  const uniNode = getBuildingNodeByArchetype(campaign, 'education');
  campaign.education.forEach(deg => {
    actions.push({
      name: `Enroll_${deg.id}`,
      cost: 0,
      precondition: (s) => s.nodeId === uniNode && s.money >= deg.baseTuitionFee && !s.degrees.includes(deg.id) && s.enrolledClasses[deg.id] === undefined && Object.keys(s.enrolledClasses).filter(k => !k.endsWith('_req')).length < (campaign.config.gameRules.maxEnrolledClasses ?? 4),
      effect: (s) => ({ ...s, money: s.money - deg.baseTuitionFee, enrolledClasses: { ...s.enrolledClasses, [deg.id]: 0 } }),
      createGameAction: () => ({ type: 'enroll', degreeId: deg.id })
    });
    actions.push({
      name: `Study_${deg.id}`,
      cost: 4,
      precondition: (s) => s.nodeId === uniNode && s.hours >= 4 && !s.degrees.includes(deg.id) && s.enrolledClasses[deg.id] !== undefined,
      effect: (s) => {
        const currentLessons = (s.enrolledClasses[deg.id] || 0) + 1;
        if (currentLessons >= deg.lessonsRequired) {
          const newEnrolled = { ...s.enrolledClasses };
          delete newEnrolled[deg.id];
          return { ...s, hours: s.hours - 4, degrees: [...s.degrees, deg.id], enrolledClasses: newEnrolled };
        }
        return { ...s, hours: s.hours - 4, enrolledClasses: { ...s.enrolledClasses, [deg.id]: currentLessons } };
      },
      createGameAction: () => ({ type: 'study', degreeId: deg.id })
    });
  });

  // Action: Relax
  const relaxCost = campaign.config.timeRules?.relaxCost || 6;
  actions.push({
    name: 'Relax',
    cost: relaxCost,
    precondition: (s) => s.hours >= relaxCost,
    effect: (s) => ({ ...s, hours: s.hours - relaxCost, happiness: Math.min(100, s.happiness + 2) }),
    createGameAction: () => ({ type: 'relax' })
  });

  return actions;
}

const actionCache = new WeakMap<CampaignBundle, Map<number, GoapAction[]>>();

function getOrBuildActions(campaign: CampaignBundle, economicIndex: number): GoapAction[] {
  let campaignCache = actionCache.get(campaign);
  if (!campaignCache) {
    campaignCache = new Map();
    actionCache.set(campaign, campaignCache);
  }
  let actions = campaignCache.get(economicIndex);
  if (!actions) {
    actions = buildActions(campaign, economicIndex);
    campaignCache.set(economicIndex, actions);
  }
  return actions;
}

export function executeAITurn(player: PlayerState, gameState: GameState, campaign: CampaignBundle): GameAction[] {
  if (player.hoursRemaining <= 0) return [];

  const s = extractState(player, gameState.turn);
  const actions = getOrBuildActions(campaign, gameState.economicIndex);

  function tryAction(name: string): GameAction | null {
    const a = actions.find(x => x.name === name);
    if (a && a.precondition(s)) return a.createGameAction(s, campaign);
    return null;
  }

  const moveTo = (archetypeOrId: string): GameAction | null => {
    let bId = getBuildingNodeByArchetype(campaign, archetypeOrId) || getBuildingNodeById(campaign, archetypeOrId);
    if (bId && s.nodeId !== bId && s.hours >= 2) {
      return { type: 'move', nodeId: bId };
    }
    return null;
  };

  // Pre-calculate targets based on Goal Allotments
  const targetWealth = player.goalAllotment.wealth * 100;
  const targetCareer = Math.ceil(player.goalAllotment.career / 1.25);
  const targetEducation = Math.ceil(Math.max(0, player.goalAllotment.education - 1) / 9);
  const targetHappiness = player.goalAllotment.happiness;

  // Always keep a rent payment in reserve so we don't go bankrupt and get garnished
  const rentBuffer = s.rentPrice;
  const shopItemIds = getCampaignShopItemIds(campaign);
  const availableItems = shopItemIds ? campaign.items.filter(i => shopItemIds.has(i.id)) : campaign.items;
  const affordableFoodItemsPre = availableItems
    .filter(i => i.category === 'food' && (s.hasFridge || i.subcategory === 'fast_food'))
    .sort((a, b) => calcItemPrice(a, gameState.economicIndex) - calcItemPrice(b, gameState.economicIndex));
  const minFoodCost = affordableFoodItemsPre.length > 0 ? calcItemPrice(affordableFoodItemsPre[0], gameState.economicIndex) : 70;
  
  const allClothes = availableItems.filter(i => i.category === 'clothes').sort((a, b) => calcItemPrice(a, gameState.economicIndex) - calcItemPrice(b, gameState.economicIndex));
  const minClothesCost = allClothes.length > 0 ? calcItemPrice(allClothes[0], gameState.economicIndex) : 50;

  // 0. Clothes (Desperate - if naked we cannot work and will permanently deadlock)
  const clothesItems = availableItems.filter(i => i.category === 'clothes').sort((a, b) => calcItemPrice(b, gameState.economicIndex) - calcItemPrice(a, gameState.economicIndex));
  let targetClothes = clothesItems[clothesItems.length - 1]; // cheapest casual
  
  // Determine minimum required uniform for current job
  let requiredUniform = 'casual';
  if (s.jobId) {
     const currentJobDef = campaign.jobs.find(j => j.id === s.jobId);
     if (currentJobDef?.requirements?.uniform) {
        requiredUniform = currentJobDef.requirements.uniform;
     }
  }

  if (clothesItems.length > 0) {
    if (s.money > 1000 || (targetCareer >= 25 && s.money > rentBuffer + 200) || requiredUniform === 'dress' || requiredUniform === 'business') {
       targetClothes = clothesItems.find(i => i.id === 'dress_clothes') || targetClothes;
    }
    if (s.money > 2000 || (targetCareer >= 45 && s.money > rentBuffer + 500) || requiredUniform === 'business') {
       targetClothes = clothesItems.find(i => i.id === 'business_suit' || i.id === 'business_clothes') || targetClothes;
    }
    
    const currentClothesType = player.inventory.selectedClothes;
    let wrongUniform = false;
    if (requiredUniform === 'business' && currentClothesType !== 'business') wrongUniform = true;
    if (requiredUniform === 'dress' && currentClothesType !== 'business' && currentClothesType !== 'dress') wrongUniform = true;

    const isDesperateForClothes = s.clothes <= 4 || wrongUniform;
    if (isDesperateForClothes) {
      let affordableClothes = targetClothes;
      if (s.money < calcItemPrice(targetClothes, gameState.economicIndex)) {
         const cheapOptions = clothesItems.filter(i => s.money >= calcItemPrice(i, gameState.economicIndex));
         if (cheapOptions.length > 0) {
            affordableClothes = cheapOptions[cheapOptions.length - 1];
         }
      }
      if (s.money >= calcItemPrice(affordableClothes, gameState.economicIndex)) {
         const storeNode = getStoreForItem(campaign, affordableClothes.id) || '';
         const buyClothes = tryAction(`BuyClothes_${affordableClothes.id}`);
         if (buyClothes) return [buyClothes];
         const move = moveTo(storeNode);
         if (move) return [move];
      }
    }
  }

  // 1. Food (Survival First)
  // If we don't have a fridge, fresh food spoils immediately! So only buy fast food if no fridge.
  const affordableFoodItems = availableItems
    .filter(i => i.category === 'food' && (s.hasFridge || i.subcategory === 'fast_food'))
    .sort((a, b) => calcItemPrice(a, gameState.economicIndex) - calcItemPrice(b, gameState.economicIndex));
    
  const needsFood = s.hasFridge ? s.food <= 2 : !s.hasFastFood;
  if (needsFood && affordableFoodItems.length > 0 && s.money >= calcItemPrice(affordableFoodItems[0], gameState.economicIndex)) {
    const bestFoodToBuy = affordableFoodItems.filter(i => s.money >= calcItemPrice(i, gameState.economicIndex)).pop() || affordableFoodItems[0];
    const buyFood = tryAction(`BuyFood_${bestFoodToBuy.id}`);
    if (buyFood) return [buyFood];
    const move = moveTo(getStoreForItem(campaign, bestFoodToBuy.id) || '');
    if (move) return [move];
  }

  // 2. Rent (If due and we have money)
  if (!s.rentPaid && s.money >= s.rentPrice) {
    const payRent = tryAction('PayRent');
    if (payRent) return [payRent];
    const move = moveTo('housing');
    if (move) return [move];
  }



  // 4. Critical Work
  // If rent is not paid and we DON'T have money, we MUST WORK! Or if we critically need money for food.
  const clothesBuffer = s.clothes <= 3 ? minClothesCost : 0;
  const minimumComfortableMoney = rentBuffer + minFoodCost + clothesBuffer;
  const criticallyNeedsMoney = s.money < minimumComfortableMoney;
  if (criticallyNeedsMoney) {
     if (s.jobId && s.hours >= 6) {
        const work = tryAction(`Work_${s.jobId}`);
        if (work) return [work];
        const jobDef = campaign.jobs.find(j => j.id === s.jobId);
        if (jobDef) {
           const move = moveTo(jobDef.locationId);
           if (move) return [move];
        }
     }
  }

  // 5. Buy Needed Items (Refrigerator)
  const fridgeItemRef = campaign.items.find(i => i.id === 'refrigerator' && i.store === 'socket_city') || campaign.items.find(i => i.id === 'refrigerator');
  const fridgeCost = fridgeItemRef ? calcItemPrice(fridgeItemRef, gameState.economicIndex) : 650;
  if (!s.hasFridge && s.money >= fridgeCost + minimumComfortableMoney) {
    const buyFridge = tryAction('BuyFridge');
    if (buyFridge) return [buyFridge];
    if (fridgeItemRef) {
       const move = moveTo(getStoreForItem(campaign, fridgeItemRef.id) || '');
       if (move) return [move];
    }
  }

  // 6. Education (Prioritize education to advance career)
  if (targetEducation > s.degrees.length) { 
    const enrolledDegree = Object.keys(s.enrolledClasses).find(k => !k.endsWith('_req'));
    const nextDegree = campaign.education.find(deg => !s.degrees.includes(deg.id) && s.enrolledClasses[deg.id] === undefined && s.money >= deg.baseTuitionFee + minimumComfortableMoney && deg.prerequisites.every(p => s.degrees.includes(p)));
    
    if (enrolledDegree) {
       if (s.hours >= 4) {
           const studyAction = tryAction(`Study_${enrolledDegree}`);
           if (studyAction) return [studyAction];
           const move = moveTo('education');
           if (move) return [move];
       }
    } else if (nextDegree && s.hours >= 2) {
       const enrollAction = tryAction(`Enroll_${nextDegree.id}`);
       if (enrollAction) return [enrollAction];
       const move = moveTo('education');
       if (move) return [move];
    }
  }

  // 7. Relax (if relaxation is dangerously low, or if happiness is getting low)
  const dangerouslyLowRelaxation = s.relaxation <= 12; 
  if (!player.turnFlags.relaxedThisTurn && (dangerouslyLowRelaxation || s.happiness < Math.max(15, targetHappiness - 10))) {
    const relaxAction = tryAction('Relax');
    if (relaxAction) return [relaxAction];
  }

  // 8. Career Upgrade & Job Search
  const targetDependability = targetCareer > 0 ? targetCareer : 0; // targetCareer is ALREADY in Dependability units
  const targetCareerProgress = player.goalAllotment.career;

  if (targetDependability > 0 || targetWealth > 0 || !s.jobId) {
    let bestJob = null;
    let bestScore = -1;
    
    for (const job of campaign.jobs) {
      const depMet = s.dep >= job.requirements.dependability;
      let uniformAffordable = true;
      if (job.requirements.uniform === 'dress' && s.money < 100 && player.inventory.selectedClothes !== 'dress' && player.inventory.selectedClothes !== 'business') uniformAffordable = false;
      if (job.requirements.uniform === 'business' && s.money < 300 && player.inventory.selectedClothes !== 'business') uniformAffordable = false;
      
      if (s.exp >= job.requirements.experience &&
          depMet && uniformAffordable &&
          job.requirements.degrees.every(d => s.degrees.includes(d))) {
          
          let score = job.baseWage * 10;
          
          const maxDepForJob = 20 + job.requirements.dependability + s.degrees.length * 5;
          const sustainableCareerProgress = calcCareerProgress(maxDepForJob - 3, true, {
            job,
            allJobs: campaign.jobs,
            raisesAtCurrentJob: job.id === s.jobId ? player.raisesAtCurrentJob : 0,
            rules: gameState.rules,
            statRules: campaign.config.statRules,
          });
          
          if (targetCareerProgress > 0 && sustainableCareerProgress >= targetCareerProgress) {
              score += 10000;
          } else if (sustainableCareerProgress < targetCareerProgress) {
             score += sustainableCareerProgress * 10;
          }

          if (score > bestScore && !s.rejectedJobs.includes(job.id)) {
              bestScore = score;
              bestJob = job;
          }
      }
    }
    
    const currentJob = campaign.jobs.find(j => j.id === s.jobId);
    let currentScore = -1;
    if (currentJob) {
       currentScore = currentJob.baseWage * 10;
       const maxDepForCurrentJob = 20 + currentJob.requirements.dependability + s.degrees.length * 5;
       const currentSustainableCareerProgress = calcCareerProgress(maxDepForCurrentJob - 3, true, {
         job: currentJob,
         allJobs: campaign.jobs,
         raisesAtCurrentJob: player.raisesAtCurrentJob,
         rules: gameState.rules,
         statRules: campaign.config.statRules,
       });
       if (targetCareerProgress > 0 && currentSustainableCareerProgress >= targetCareerProgress) {
           currentScore += 10000;
       } else if (currentSustainableCareerProgress < targetCareerProgress) {
           currentScore += currentSustainableCareerProgress * 10;
       }
    }
    
    if (bestJob && bestScore > currentScore) {
      const applyAction = tryAction(`Apply_${bestJob.id}`);
      if (applyAction) return [applyAction];
      const move = moveTo('employment');
      if (move) return [move];
    }
  }

  // 9. Clothes Upgrades (if we have comfortable money and want a career)
  if (clothesItems.length > 0) {
    const currentClothesType = player.inventory.selectedClothes;
    const currentScore = s.clothes > 0 ? (currentClothesType === 'business' ? 3 : (currentClothesType === 'dress' ? 2 : 1)) : 0;
    const targetScore = targetClothes.id.includes('business') ? 3 : (targetClothes.id.includes('dress') ? 2 : 1);
    
    const hasTargetClothes = currentScore >= targetScore && s.clothes > 1;
    const requiredMoney = calcItemPrice(targetClothes, gameState.economicIndex) + minimumComfortableMoney;
    
    if (!hasTargetClothes && s.money >= requiredMoney) {
      const storeNode = getStoreForItem(campaign, targetClothes.id) || '';
      const buyClothes = tryAction(`BuyClothes_${targetClothes.id}`);
      if (buyClothes) return [buyClothes];
      const move = moveTo(storeNode);
      if (move) return [move];
    }
  }

  // 10. Work (Aggressive Wealth & Career Trajectory)
  // Work less if we met our goals and don't need money.
  const needsMoney = s.money < targetWealth + rentBuffer;
  // Work is needed for dependability and career progress
  const currentJobForWork = s.jobId ? campaign.jobs.find(j => j.id === s.jobId) : null;
  const currentCareerProgress = calcCareerProgress(s.dep, !!s.jobId, {
    job: currentJobForWork,
    allJobs: campaign.jobs,
    raisesAtCurrentJob: player.raisesAtCurrentJob,
    rules: gameState.rules,
    statRules: campaign.config.statRules,
  });
  const needsCareer = gameState.rules.tieredCareerGoal
    ? currentCareerProgress < player.goalAllotment.career && s.dep < (campaign.config.statRules?.careerPerformanceDepTarget ?? 80)
    : s.dep < targetCareer;
  if ((needsMoney || needsCareer) && s.jobId && s.hours >= 6) {
     const work = tryAction(`Work_${s.jobId}`);
     if (work) return [work];
     const jobDef = campaign.jobs.find(j => j.id === s.jobId);
     if (jobDef) {
        const move = moveTo(jobDef.locationId);
        if (move) return [move];
     }
  }

  // 11. Stockpile Food if rich
  if (s.money > 200 + rentBuffer && s.food < 10) {
    if (affordableFoodItems.length > 0) {
        const bestFoodToBuy = affordableFoodItems.filter(i => s.money >= calcItemPrice(i, gameState.economicIndex)).pop() || affordableFoodItems[0];
        const buyFood = tryAction(`BuyFood_${bestFoodToBuy.id}`);
        if (buyFood) return [buyFood];
        const move = moveTo(getStoreForItem(campaign, bestFoodToBuy.id) || '');
        if (move) return [move];
    }
  }

  // 12. Fallback Relax
  const relaxAction = tryAction('Relax');
  if (relaxAction) return [relaxAction];

  // 13. Fallback Work
  if (s.jobId && s.hours >= 6) {
    const work = tryAction(`Work_${s.jobId}`);
    if (work) return [work];
    const jobDef = campaign.jobs.find(j => j.id === s.jobId);
    if (jobDef) {
       const move = moveTo(jobDef.locationId);
       if (move) return [move];
    }
  }



  return [];
}

/**
 * Utility evaluation for AI players selecting an alternative weekend card.
 * Scores options based on current stat deficits (Mental, Dep, Social) weighted against cash reserves.
 */
export function selectAiWeekendCard(player: PlayerState, cards: WeekendCard[]): string {
  if (cards.length === 0) return '';
  if (cards.length === 1) return cards[0].id;

  let bestCard = cards.reduce((cheapest, c) => (c.costMin < cheapest.costMin ? c : cheapest), cards[0]);
  let bestScore = -Infinity;

  const currentMoney = player.money;
  const mental = player.mentalCondition ?? player.relaxation ?? 50;
  const dep = player.dependability ?? 50;
  const social = player.social ?? 10;
  const mess = player.mess ?? 0;
  const physical = player.physicalCondition ?? 50;

  for (const card of cards) {
    if (card.costMin > currentMoney) {
      continue; // Unaffordable
    }
    const avgCost = (card.costMin + card.costMax) / 2;
    const effectiveCost = Math.min(avgCost, currentMoney);

    let utility = 0;

    // Money penalty: spending hurts more if low on funds
    const moneyBuffer = currentMoney - effectiveCost;
    if (moneyBuffer < 20) {
      utility -= 40;
    } else if (moneyBuffer < 50) {
      utility -= 15;
    } else {
      utility -= effectiveCost * 0.1;
    }

    // Special bonus evaluation
    if (card.isSpecial) {
      utility += (card.specialBonus ?? 3) * 10;
    }

    // Ticket resale evaluation
    if (card.type === 'ticket_resale') {
      const payout = card.resalePayout || 0;
      if (currentMoney < 15) {
        utility += payout * 1.5 + 40;
      } else if (currentMoney < 50) {
        utility += payout * 0.8 + 20;
      } else {
        utility += payout * 0.3;
      }
    }

    // Stat gain evaluation
    const avgBonus = (card.potentialBonusMin + card.potentialBonusMax) / 2;
    if (card.targetStat === 'mental') {
      const mentalDeficit = Math.max(0, 70 - mental);
      utility += avgBonus * (mentalDeficit > 30 ? 15 : 6);
    } else if (card.targetStat === 'dependability') {
      const depDeficit = Math.max(0, 80 - dep);
      utility += avgBonus * (depDeficit > 30 ? 18 : 8);
    } else if (card.targetStat === 'social') {
      const socialDeficit = Math.max(0, 50 - social);
      utility += avgBonus * (socialDeficit > 20 ? 12 : 5);
    } else if (card.targetStat === 'physical') {
      const physDeficit = Math.max(0, 60 - physical);
      utility += avgBonus * (physDeficit > 20 ? 15 : 6);
    } else if (card.targetStat === 'mess') {
      if (mess > 20) utility += 15;
      else if (mess > 10) utility += 5;
      if (physical < 20) utility -= 10;
    }

    // Secondary stat evaluation for tickets
    if (card.type === 'ticket' && card.secondaryStat === 'social') {
      const socBonus = card.potentialSecondaryBonusMin ?? 1;
      const socialDeficit = Math.max(0, 50 - social);
      utility += socBonus * (socialDeficit > 20 ? 12 : 5);
    }

    // Sprint cards evaluation
    if (card.id === 'weekend_cramming_sprint') {
      const hasClasses = Object.keys(player.enrolledClasses || {}).some(k => !k.endsWith('_req'));
      if (hasClasses) utility += 35;
    } else if (card.id === 'weekend_overtime_grind') {
      if (player.currentJobId) utility += 25;
    }

    // Broke options
    if (card.type === 'clean') {
      if (mess > 15 && physical > 15) utility += 20;
    } else if (card.type === 'rest') {
      if (mental < 40) utility += 15;
    }

    if (utility > bestScore) {
      bestScore = utility;
      bestCard = card;
    }
  }

  return bestCard.id;
}

