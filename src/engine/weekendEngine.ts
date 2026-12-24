import type { WeekendDef, CampaignBundle } from './dataLoader';
import type { Random } from '../utils/rng';
import { applyHappinessChange } from './statEffects';
import type { PlayerState, GameEvent, GameRules, WeekendCard, WeekendDeckTier, StatModification } from './gameState';
import { type StatRules, isAdvancedStatRules } from './rules';
import { calcRequiredLessons } from './educationEngine';
import { roundToResolution, hasHighCoffeeIntake } from './statMath';
import { resolveDecision, type ReplayContext } from './replayTypes';
import { pickSierraWeekend } from './sierraRules';

// Helper to determine cost based on price range
function getWeekendCost(
  priceType: 'cheap' | 'medium' | 'expensive',
  playerMoney: number,
  rng: Random,
  replay?: ReplayContext,
  playerId: string = 'player'
): number {
  let min = 0;
  let max = 0;
  switch (priceType) {
    case 'cheap': min = 5; max = 20; break;
    case 'medium': min = 15; max = 55; break;
    case 'expensive': min = 50; max = 100; break;
  }
  const cost = resolveDecision(replay, `weekend_classic_cost_${playerId}`, () =>
    Math.floor(rng.next() * (max - min + 1)) + min
  );
  return Math.min(cost, playerMoney);
}

// ─────────────────────────────────────────────────────────────────────────────
// ALTERNATIVE WEEKEND DECK ENGINE
// ─────────────────────────────────────────────────────────────────────────────
export { FREE_WEEKEND_CARDS, EVENT_SOUVENIRS } from './weekendCards';
import { buildTicketCards, buildCardFromId, EVENT_SOUVENIRS } from './weekendCards';

export function initPlayerWeekendDecks(player: PlayerState, weekendData: WeekendDef, rng: Random): PlayerState {
  const freeCards = ['free_stay_home', 'free_deep_clean', 'free_park_walk', 'free_porch_chat'];
  const cheapCards: string[] = [];
  const mediumCards: string[] = [];
  const expensiveCards: string[] = [];

  const count = weekendData.randomWeekends?.length || 42;
  if (count >= 42) {
    for (let i = 0; i < count; i++) {
      const cardId = `random_${i}`;
      if (i < 28) {
        cheapCards.push(cardId);
      } else if (i < 35) {
        mediumCards.push(cardId);
      } else {
        expensiveCards.push(cardId);
      }
    }
  } else {
    // Proportional distribution for campaigns with custom / fewer random weekends (e.g. Advanced 2000)
    // ~50% cheap, ~25% medium, ~25% expensive
    const cheapCutoff = Math.max(1, Math.floor(count * 0.50));
    const mediumCutoff = Math.max(cheapCutoff + 1, Math.floor(count * 0.75));
    for (let i = 0; i < count; i++) {
      const cardId = `random_${i}`;
      if (i < cheapCutoff) {
        cheapCards.push(cardId);
      } else if (i < mediumCutoff) {
        mediumCards.push(cardId);
      } else {
        expensiveCards.push(cardId);
      }
    }
  }

  // Owned appliances: add durable_${id} to cheap deck
  if (player.inventory?.appliances) {
    const isAnyTv = (id: string) => id === 'color_tv' || id === 'bw_tv' || id === 'crt_tv' || id === 'plasma_tv';
    const hasTv = player.inventory.appliances.some(a => isAnyTv(a.id) && !a.isBroken);
    for (const app of player.inventory.appliances) {
      if (app.isBroken) continue;
      if (app.id === 'vcr' && !hasTv) continue;
      const cardId = `durable_${app.id}`;
      if (!cheapCards.includes(cardId)) {
        cheapCards.push(cardId);
      }
    }
  }

  return {
    ...player,
    weekendDecks: {
      free: {
        drawPile: rng.shuffle([...freeCards]),
        discardPile: []
      },
      cheap: {
        drawPile: rng.shuffle([...cheapCards]),
        discardPile: []
      },
      medium: {
        drawPile: rng.shuffle([...mediumCards]),
        discardPile: []
      },
      expensive: {
        drawPile: rng.shuffle([...expensiveCards]),
        discardPile: []
      }
    },
    recentWeekendTiers: player.recentWeekendTiers ? [...player.recentWeekendTiers] : [],
    recentWeekendPicks: player.recentWeekendPicks ? [...player.recentWeekendPicks] : []
  };
}

export function addApplianceCardToDeck(
  player: PlayerState,
  applianceId: string,
  rng?: Random,
  replay?: ReplayContext
): PlayerState {
  if (!player.weekendDecks) return player;
  const isAnyTv = (id: string) => id === 'color_tv' || id === 'bw_tv' || id === 'crt_tv' || id === 'plasma_tv';
  const hasTv = player.inventory?.appliances?.some(a => isAnyTv(a.id) && !a.isBroken);
  if (applianceId === 'vcr' && !hasTv) {
    return player;
  }
  const currentDecks = { ...player.weekendDecks };
  const cardId = `durable_${applianceId}`;
  const cheap = { ...currentDecks.cheap };
  if (!cheap.drawPile.includes(cardId) && !cheap.discardPile.includes(cardId)) {
    const newDraw = [...cheap.drawPile, cardId];
    cheap.drawPile = rng
      ? resolveDecision(replay, `weekend_add_durable_${player.id}_${applianceId}`, () => rng.shuffle(newDraw))
      : newDraw;
    currentDecks.cheap = cheap;
  }

  // If a TV was added, check if player has an unbroken VCR that needs to be added
  if (isAnyTv(applianceId)) {
    const hasVcr = player.inventory?.appliances?.some(a => a.id === 'vcr' && !a.isBroken);
    if (hasVcr) {
      const vcrCardId = 'durable_vcr';
      const cheap2 = { ...currentDecks.cheap };
      if (!cheap2.drawPile.includes(vcrCardId) && !cheap2.discardPile.includes(vcrCardId)) {
        const newDraw2 = [...cheap2.drawPile, vcrCardId];
        cheap2.drawPile = rng
          ? resolveDecision(replay, `weekend_add_durable_${player.id}_vcr`, () => rng.shuffle(newDraw2))
          : newDraw2;
        currentDecks.cheap = cheap2;
      }
    }
  }
  return {
    ...player,
    weekendDecks: currentDecks
  };
}

export function removeApplianceCardFromDeck(player: PlayerState, applianceId: string): PlayerState {
  if (!player.weekendDecks) return player;
  const isAnyTv = (id: string) => id === 'color_tv' || id === 'bw_tv' || id === 'crt_tv' || id === 'plasma_tv';
  const cardId = `durable_${applianceId}`;
  const currentDecks = {
    ...player.weekendDecks,
    cheap: {
      drawPile: player.weekendDecks.cheap.drawPile.filter(id => id !== cardId),
      discardPile: player.weekendDecks.cheap.discardPile.filter(id => id !== cardId)
    }
  };
  // If a TV was removed, check if player has any unbroken TV remaining. If not, remove durable_vcr too!
  if (isAnyTv(applianceId)) {
    const hasTv = player.inventory?.appliances?.some(a => isAnyTv(a.id) && !a.isBroken);
    if (!hasTv) {
      const vcrCardId = 'durable_vcr';
      currentDecks.cheap = {
        drawPile: currentDecks.cheap.drawPile.filter(id => id !== vcrCardId),
        discardPile: currentDecks.cheap.discardPile.filter(id => id !== vcrCardId)
      };
    }
  }
  return {
    ...player,
    weekendDecks: currentDecks
  };
}

export function generateWeekendChoices(
  player: PlayerState,
  _turnNumber: number,
  weekendData: WeekendDef,
  rng: Random,
  campaign?: CampaignBundle,
  rules?: GameRules,
  previousPlayer?: PlayerState,
  replay?: ReplayContext
): { player: PlayerState; cards: WeekendCard[] } {
  const decisionResult = resolveDecision(replay, `weekend_choices_${player.id}`, () => {
    let workingPlayer = player.weekendDecks ? structuredClone(player) : initPlayerWeekendDecks(player, weekendData, rng);
    if (!workingPlayer.weekendDecks!.free) {
      workingPlayer.weekendDecks!.free = {
        drawPile: rng.shuffle(['free_stay_home', 'free_deep_clean', 'free_park_walk', 'free_porch_chat']),
        discardPile: []
      };
    }
    const decks = workingPlayer.weekendDecks!;

    // Check tickets before broke check so broke players holding tickets can scalp them
    const tickets = workingPlayer.inventory?.tickets || { baseball: 0, theatre: 0, concert: 0 };
    let heldTicketType: 'baseball' | 'theatre' | 'concert' | null = null;
    if (tickets.baseball > 0 && weekendData.ticketWeekends?.baseball) heldTicketType = 'baseball';
    else if (tickets.theatre > 0 && weekendData.ticketWeekends?.theatre) heldTicketType = 'theatre';
    else if (tickets.concert > 0 && weekendData.ticketWeekends?.concert) heldTicketType = 'concert';

    const isCaffeineRule = Boolean(rules?.enableCaffeineSystem ?? campaign?.config?.gameRules?.enableCaffeineSystem);
    const coffeeSourcePlayer = previousPlayer ?? player;
    const isSprintEligible = hasHighCoffeeIntake(coffeeSourcePlayer, { enableCaffeineSystem: isCaffeineRule });
    const hasEnrolledClasses = Object.keys(player.enrolledClasses || {}).length > 0;
    const hasJob = player.currentJobId !== null;
    const pickSprintCard = (): WeekendCard | null => {
      if (!isSprintEligible || (!hasEnrolledClasses && !hasJob)) return null;
      let sprintCardId = 'weekend_cramming_sprint';
      if (hasJob && !hasEnrolledClasses) {
        sprintCardId = 'weekend_overtime_grind';
      } else if (hasJob && hasEnrolledClasses) {
        sprintCardId = rng.next() < 0.5 ? 'weekend_cramming_sprint' : 'weekend_overtime_grind';
      }
      return buildCardFromId(sprintCardId, 'free', weekendData, workingPlayer, rng);
    };

    // 1. Broke players without tickets (money < 5): Offer exactly two distinct $0 cards from the free pool
    if (workingPlayer.money < 5 && !heldTicketType) {
      if (!decks.free || decks.free.drawPile.length < 2) {
        const allFree = ['free_stay_home', 'free_deep_clean', 'free_park_walk', 'free_porch_chat'];
        const combined = [...(decks.free?.drawPile || []), ...(decks.free?.discardPile || [])];
        const remaining = allFree.filter(id => !combined.includes(id));
        decks.free = {
          drawPile: rng.shuffle([...combined, ...remaining]),
          discardPile: []
        };
      }
      const sprintCard = pickSprintCard();
      const id1 = decks.free.drawPile.pop() || 'free_stay_home';
      const card1 = buildCardFromId(id1, 'free', weekendData, workingPlayer, rng);
      const card2 = sprintCard ?? buildCardFromId(decks.free.drawPile.pop() || 'free_deep_clean', 'free', weekendData, workingPlayer, rng);
      const brokeCards = sprintCard ? [sprintCard, card1] : [card1, card2];
      return { weekendDecks: decks, cards: brokeCards };
    }

    // 2. Solvent players (or players with tickets): 3 choices
    const drawnCards: WeekendCard[] = [];

    // 2a. Ticket guarantee: If holding ticket, guarantee attend (if affordable) and resale cards
    if (heldTicketType) {
      const ticketCount = tickets[heldTicketType];
      const { attendCard, resaleCard } = buildTicketCards(heldTicketType, ticketCount, weekendData, rng);
      if (workingPlayer.money >= attendCard.costMin) {
        drawnCards.push(attendCard);
        drawnCards.push(resaleCard);
      } else {
        // Cannot afford to go out with cash - scalping appears INSTEAD of attend card
        drawnCards.push(resaleCard);
      }
    }

    // 2b. High-Coffee Weekend Sprint Guarantee (Advanced 2000)
    if (drawnCards.length < 3) {
      const sprintCard = pickSprintCard();
      if (sprintCard) {
        drawnCards.push(sprintCard);
      }
    }

    const slotsNeeded = 3 - drawnCards.length;

    const getTierWeights = (): { tier: WeekendDeckTier; weight: number }[] => {
      let base: Record<WeekendDeckTier, number>;
      if (_turnNumber <= 3) {
        base = { cheap: 4.0, free: 2.0, medium: 1.0, expensive: 0.1 };
      } else if (_turnNumber <= 7) {
        base = { cheap: 2.5, medium: 2.5, free: 1.5, expensive: 1.0 };
      } else {
        base = { expensive: 2.5, medium: 2.0, cheap: 1.5, free: 1.0 };
      }

      const affordable: WeekendDeckTier[] = ['free'];
      if (workingPlayer.money >= 5) affordable.push('cheap');
      if (workingPlayer.money >= 15) affordable.push('medium');
      if (workingPlayer.money >= 50) affordable.push('expensive');

      const recentTiers = workingPlayer.recentWeekendTiers || [];
      return affordable.map(t => {
        let w = base[t];
        const picks = recentTiers.filter(rt => rt === t).length;
        w *= (1 + picks * 0.75);
        return { tier: t, weight: w };
      });
    };

    // Stat and type momentum bias from recent picks
    const recentPicks = workingPlayer.recentWeekendPicks || [];
    const statMomentum: Record<string, number> = {};
    const typeMomentum: Record<string, number> = {};
    for (const p of recentPicks) {
      if (p.targetStat) statMomentum[p.targetStat] = (statMomentum[p.targetStat] || 0) + 1;
      if (p.type) typeMomentum[p.type] = (typeMomentum[p.type] || 0) + 1;
    }

    for (let slot = 0; slot < slotsNeeded; slot++) {
      let candidateCard: WeekendCard | null = null;
      let attempts = 0;
      const maxAttempts = 35;

      while (attempts < maxAttempts) {
        attempts++;
        const tierWeights = getTierWeights();
        const totalWeight = tierWeights.reduce((sum, tw) => sum + tw.weight, 0);
        let r = rng.next() * totalWeight;
        let selectedTier: WeekendDeckTier = tierWeights[0].tier;
        for (const tw of tierWeights) {
          if (r <= tw.weight) {
            selectedTier = tw.tier;
            break;
          }
          r -= tw.weight;
        }

        const deck = decks[selectedTier];
        if (!deck || deck.drawPile.length === 0) {
          if (deck && deck.discardPile.length > 0) {
            deck.drawPile = rng.shuffle([...deck.discardPile]);
            deck.discardPile = [];
          } else {
            continue;
          }
        }

        // Sample candidate cards from the draw pile and apply stat/type momentum weighting
        const sampleCount = Math.min(6, deck.drawPile.length);
        const candidateIds = deck.drawPile.slice(-sampleCount);
        let chosenCandidateIndex = candidateIds.length - 1;

        if (candidateIds.length > 1) {
          const candidateScores = candidateIds.map(cid => {
            const testCard = buildCardFromId(cid, selectedTier, weekendData, workingPlayer, rng);
            const statScore = testCard.targetStat ? (statMomentum[testCard.targetStat] || 0) : 0;
            const typeScore = testCard.type ? (typeMomentum[testCard.type] || 0) : 0;
            return 1.0 + statScore * 1.5 + typeScore * 0.75;
          });
          const totalScore = candidateScores.reduce((sum, s) => sum + s, 0);
          let randScore = rng.next() * totalScore;
          for (let i = 0; i < candidateScores.length; i++) {
            if (randScore <= candidateScores[i]) {
              chosenCandidateIndex = i;
              break;
            }
            randScore -= candidateScores[i];
          }
        }

        const actualIndexInPile = deck.drawPile.length - sampleCount + chosenCandidateIndex;
        const [cardId] = deck.drawPile.splice(actualIndexInPile, 1);
        if (!cardId) continue;

        const card = buildCardFromId(cardId, selectedTier, weekendData, workingPlayer, rng);

        // Constraint 1: Never duplicate card id
        if (drawnCards.some(c => c.id === card.id)) {
          deck.drawPile.unshift(cardId);
          continue;
        }

        // Constraint 2: Never 3 cards of the exact same type
        if (drawnCards.length >= 2) {
          const type0 = drawnCards[0].type;
          const allSameTypeSoFar = drawnCards.every(c => c.type === type0);
          if (allSameTypeSoFar && card.type === type0) {
            deck.drawPile.unshift(cardId);
            continue;
          }
        }

        // Constraint 3: If two cards share the same type, they cannot share the same tier
        const sameTypeCard = drawnCards.find(c => c.type === card.type);
        if (sameTypeCard && sameTypeCard.tier === card.tier) {
          deck.drawPile.unshift(cardId);
          continue;
        }

        // Constraint 4: Never 3 cards of the exact same target stat
        if (card.targetStat && drawnCards.length >= 2) {
          const stat0 = drawnCards[0].targetStat;
          const allSameStatSoFar = drawnCards.every(c => c.targetStat === stat0);
          if (allSameStatSoFar && card.targetStat === stat0) {
            deck.drawPile.unshift(cardId);
            continue;
          }
        }

        candidateCard = card;
        break;
      }

      if (!candidateCard) {
        const fallbackTier: 'cheap' | 'free' = decks.cheap.drawPile.length > 0 ? 'cheap' : 'free';
        const fallbackDeck = decks[fallbackTier] || decks.cheap;
        if (fallbackDeck.drawPile.length === 0 && fallbackDeck.discardPile.length > 0) {
          fallbackDeck.drawPile = rng.shuffle([...fallbackDeck.discardPile]);
          fallbackDeck.discardPile = [];
        }
        let fallbackId = fallbackDeck.drawPile.find(id => {
          if (drawnCards.some(c => c.id === id)) return false;
          const testCard = buildCardFromId(id, fallbackTier, weekendData, workingPlayer, rng);
          if (drawnCards.length >= 2 && drawnCards.every(c => c.type === drawnCards[0].type) && testCard.type === drawnCards[0].type) {
            return false;
          }
          return true;
        });
        if (!fallbackId) {
          fallbackId = fallbackDeck.drawPile.find(id => !drawnCards.some(c => c.id === id)) || fallbackDeck.drawPile.pop() || 'random_0';
          fallbackDeck.drawPile = fallbackDeck.drawPile.filter(id => id !== fallbackId);
        } else {
          fallbackDeck.drawPile = fallbackDeck.drawPile.filter(id => id !== fallbackId);
        }
        candidateCard = buildCardFromId(fallbackId, fallbackTier, weekendData, workingPlayer, rng);
      }

      drawnCards.push(candidateCard);
    }

    return { weekendDecks: decks, cards: drawnCards };
  });

  const clonedCards = structuredClone(decisionResult.cards);
  const updatedPlayer: PlayerState = {
    ...player,
    weekendDecks: structuredClone(decisionResult.weekendDecks),
    offeredWeekendCards: clonedCards
  };
  return { player: updatedPlayer, cards: clonedCards };
}

export function mergeWeekendModifications(
  cardMods: StatModification[],
  maintenanceMods?: StatModification[]
): StatModification[] {
  const statMap = new Map<string, {
    diff: number;
    breakdown: { source: string; diff: number }[];
    label?: string;
  }>();

  for (const c of cardMods) {
    if (c.diff === 0) continue;
    const sourceLabel = c.label || 'Weekend Activity';
    const entry = statMap.get(c.stat) || { diff: 0, breakdown: [] };
    entry.diff += c.diff;
    if (c.breakdown && c.breakdown.length > 0) {
      entry.breakdown.push(...c.breakdown);
    } else {
      entry.breakdown.push({ source: sourceLabel, diff: c.diff });
    }
    statMap.set(c.stat, entry);
  }

  if (maintenanceMods) {
    for (const m of maintenanceMods) {
      if (m.diff === 0) continue;
      const sourceLabel = m.label || 'Weekly Maintenance';
      const entry = statMap.get(m.stat) || { diff: 0, breakdown: [] };
      entry.diff += m.diff;
      if (m.breakdown && m.breakdown.length > 0) {
        entry.breakdown.push(...m.breakdown);
      } else {
        entry.breakdown.push({ source: sourceLabel, diff: m.diff });
      }
      statMap.set(m.stat, entry);
    }
  }

  const result: StatModification[] = [];
  for (const [stat, data] of statMap.entries()) {
    if (data.diff !== 0) {
      result.push({
        stat,
        diff: data.diff,
        ...(data.breakdown.length === 1 ? { label: data.breakdown[0].source } : {}),
        ...(data.breakdown.length > 1 ? { breakdown: data.breakdown } : {})
      });
    }
  }
  return result;
}

function maintainDecksOnChoice(
  player: PlayerState,
  chosenCard: WeekendCard,
  allCards: WeekendCard[],
  rng: Random,
  replay?: ReplayContext
): void {
  const isSpecialSprint = (c: WeekendCard) =>
    c.id === 'weekend_cramming_sprint' || c.id === 'weekend_overtime_grind';

  if (player.weekendDecks) {
    const chosenTier = chosenCard.tier;
    if (chosenTier && player.weekendDecks[chosenTier] && !isSpecialSprint(chosenCard)) {
      player.weekendDecks[chosenTier].discardPile.push(chosenCard.id);
    }

    for (const other of allCards) {
      if (other.id !== chosenCard.id && other.type !== 'ticket' && other.type !== 'ticket_resale' && !isSpecialSprint(other)) {
        const oTier = other.tier;
        if (oTier && player.weekendDecks[oTier]) {
          player.weekendDecks[oTier].drawPile.push(other.id);
          const unshuffled = [...player.weekendDecks[oTier].drawPile];
          player.weekendDecks[oTier].drawPile = resolveDecision(
            replay,
            `weekend_reinsert_${player.id}_${oTier}_${other.id}`,
            () => rng.shuffle(unshuffled)
          );
        }
      }
    }
  }

  const currentRecent = player.recentWeekendTiers || [];
  player.recentWeekendTiers = [...currentRecent, chosenCard.tier].slice(-4);
  const currentPicks = player.recentWeekendPicks || [];
  player.recentWeekendPicks = [...currentPicks, {
    tier: chosenCard.tier,
    type: chosenCard.type,
    targetStat: chosenCard.targetStat
  }].slice(-4);
}

export function resolveWeekendChoice(
  player: PlayerState,
  selectedCardId: string,
  rng: Random,
  rules?: GameRules,
  statRules?: StatRules,
  campaign?: CampaignBundle,
  turnNumber?: number,
  replay?: ReplayContext
): PlayerState {
  let updatedPlayer: PlayerState = {
    ...player,
    inventory: {
      ...player.inventory,
      tickets: { ...player.inventory.tickets }
    },
    ...(player.enrolledClasses ? { enrolledClasses: { ...player.enrolledClasses } } : {}),
    ...(player.weekendDecks ? { weekendDecks: structuredClone(player.weekendDecks) } : {})
  };

  const cards = updatedPlayer.offeredWeekendCards || [];
  const card = cards.find(c => c.id === selectedCardId) || cards[0];

  if (!card) {
    return updatedPlayer;
  }

  const modifications: StatModification[] = [];
  const savedMaintenanceMods = updatedPlayer.maintenanceModifications
    ? [...updatedPlayer.maintenanceModifications]
    : undefined;

  function finalizeWeekendResult(
    cost: number = 0,
    happinessBonus?: number,
    souvenir?: { id: string; name: string; icon: string }
  ): PlayerState {
    const finalMods = mergeWeekendModifications(modifications, savedMaintenanceMods);
    updatedPlayer.maintenanceModifications = undefined;
    updatedPlayer.weekendResult = {
      event: { key: card.eventKey },
      cost,
      ...(happinessBonus !== undefined ? { happinessBonus } : {}),
      modifications: finalMods,
      activityModifications: modifications.length > 0 ? [...modifications] : undefined,
      maintenanceModifications: savedMaintenanceMods && savedMaintenanceMods.length > 0 ? savedMaintenanceMods : undefined,
      chosenCard: card,
      ...(souvenir ? { souvenir } : {})
    };
    updatedPlayer.offeredWeekendCards = undefined;
    return updatedPlayer;
  }

  const advStatRules = isAdvancedStatRules(statRules) ? statRules : undefined;

  // 1. Handle Broke / Free Stay Home
  if (card.id === 'broke_stay_home' || card.id === 'free_stay_home') {
    const mentalBonus = 2;
    const physicalBonus = 1;
    const messIncrease = 2;

    if (rules?.usePhysicalMentalConditions) {
      const maxMental = updatedPlayer.mentalConditionMax ?? advStatRules?.maxMentalCondition ?? 50;
      updatedPlayer.mentalCondition = Math.min(maxMental, (updatedPlayer.mentalCondition ?? 50) + mentalBonus);
      modifications.push({ stat: 'mental', diff: mentalBonus });

      const maxPhys = updatedPlayer.physicalConditionMax ?? advStatRules?.initialPhysicalMax ?? 50;
      updatedPlayer.physicalCondition = Math.min(maxPhys, (updatedPlayer.physicalCondition ?? 50) + physicalBonus);
      modifications.push({ stat: 'physical', diff: physicalBonus });
    } else {
      updatedPlayer = applyHappinessChange(updatedPlayer, mentalBonus, 'weekend_bonus', rules || ({} as any), statRules);
      modifications.push({ stat: 'happiness', diff: mentalBonus });
    }

    if (rules?.trackMess) {
      updatedPlayer.mess = (updatedPlayer.mess || 0) + messIncrease;
      modifications.push({ stat: 'mess', diff: messIncrease });
    }

    // Expire all tickets
    if (updatedPlayer.inventory?.tickets) {
      updatedPlayer.inventory.tickets = { baseball: 0, theatre: 0, concert: 0 };
    }

    maintainDecksOnChoice(updatedPlayer, card, cards, rng, replay);
    return finalizeWeekendResult(0, mentalBonus);
  }

  // 2. Handle Broke / Free Deep Clean
  if (card.id === 'broke_deep_clean' || card.id === 'free_deep_clean') {
    const physicalCost = card.id === 'broke_deep_clean' ? 2 : 1;
    const messReduction = 10;

    if (rules?.usePhysicalMentalConditions) {
      const minPhys = updatedPlayer.minPhysicalCondition ?? 1;
      updatedPlayer.physicalCondition = Math.max(minPhys, (updatedPlayer.physicalCondition ?? 50) - physicalCost);
      modifications.push({ stat: 'physical', diff: -physicalCost });
    }

    if (rules?.trackMess) {
      const currentMess = updatedPlayer.mess || 0;
      const newMess = Math.max(0, currentMess - messReduction);
      const actualDiff = newMess - currentMess;
      updatedPlayer.mess = newMess;
      if (actualDiff !== 0) {
        modifications.push({ stat: 'mess', diff: actualDiff });
      }
    }

    // Expire all tickets
    if (updatedPlayer.inventory?.tickets) {
      updatedPlayer.inventory.tickets = { baseball: 0, theatre: 0, concert: 0 };
    }

    maintainDecksOnChoice(updatedPlayer, card, cards, rng, replay);
    return finalizeWeekendResult(0);
  }

  // 3. Handle Free Park Walk
  if (card.id === 'free_park_walk') {
    const physicalGain = 2;
    const messIncrease = 2;

    if (rules?.usePhysicalMentalConditions) {
      const maxPhys = updatedPlayer.physicalConditionMax ?? advStatRules?.initialPhysicalMax ?? 50;
      updatedPlayer.physicalCondition = Math.min(maxPhys, (updatedPlayer.physicalCondition ?? 50) + physicalGain);
      modifications.push({ stat: 'physical', diff: physicalGain });
    }

    if (rules?.trackMess) {
      updatedPlayer.mess = (updatedPlayer.mess || 0) + messIncrease;
      modifications.push({ stat: 'mess', diff: messIncrease });
    }

    if (updatedPlayer.inventory?.tickets) {
      updatedPlayer.inventory.tickets = { baseball: 0, theatre: 0, concert: 0 };
    }

    maintainDecksOnChoice(updatedPlayer, card, cards, rng, replay);
    return finalizeWeekendResult(0);
  }

  // 4. Handle Free Porch Chat
  if (card.id === 'free_porch_chat') {
    const socialGain = 2;
    const messIncrease = 2;

    if (rules?.trackSocial) {
      const maxSoc = advStatRules?.maxSocial ?? 99;
      updatedPlayer.social = Math.min(maxSoc, (updatedPlayer.social || 10) + socialGain);
      modifications.push({ stat: 'social', diff: socialGain });
    }

    if (rules?.trackMess) {
      updatedPlayer.mess = (updatedPlayer.mess || 0) + messIncrease;
      modifications.push({ stat: 'mess', diff: messIncrease });
    }

    if (updatedPlayer.inventory?.tickets) {
      updatedPlayer.inventory.tickets = { baseball: 0, theatre: 0, concert: 0 };
    }

    maintainDecksOnChoice(updatedPlayer, card, cards, rng, replay);
    return finalizeWeekendResult(0);
  }

  // 5. Handle Ticket Resale
  if (card.type === 'ticket_resale') {
    const payout = card.resalePayout || 0;
    updatedPlayer.money += payout;
    if (payout > 0) {
      modifications.push({ stat: 'money', diff: payout });
    }

    if (updatedPlayer.inventory?.tickets) {
      updatedPlayer.inventory.tickets = { baseball: 0, theatre: 0, concert: 0 };
    }

    maintainDecksOnChoice(updatedPlayer, card, cards, rng, replay);
    return finalizeWeekendResult(0);
  }

  // 6. Handle Ticket Event Attendance
  if (card.type === 'ticket') {
    const rawCost = resolveDecision(replay, `weekend_ticket_cost_${updatedPlayer.id}`, () =>
      card.costMax > card.costMin
        ? Math.floor(rng.next() * (card.costMax - card.costMin + 1)) + card.costMin
        : (card.costMin || 0)
    );
    const cost = Math.min(rawCost, updatedPlayer.money);
    updatedPlayer.money -= cost;
    if (cost > 0) {
      modifications.push({ stat: 'money', diff: -cost });
    }

    const mentalBonus = resolveDecision(replay, `weekend_ticket_mental_${updatedPlayer.id}`, () =>
      (card.potentialBonusMax && card.potentialBonusMax > card.potentialBonusMin)
        ? Math.floor(rng.next() * (card.potentialBonusMax - card.potentialBonusMin + 1)) + card.potentialBonusMin
        : card.potentialBonusMin
    );
    const secMin = card.potentialSecondaryBonusMin || 0;
    const secMax = card.potentialSecondaryBonusMax || secMin;
    const socialBonus = resolveDecision(replay, `weekend_ticket_social_${updatedPlayer.id}`, () =>
      (secMax > secMin)
        ? Math.floor(rng.next() * (secMax - secMin + 1)) + secMin
        : secMin
    );

    if (rules?.usePhysicalMentalConditions) {
      const maxMental = updatedPlayer.mentalConditionMax ?? advStatRules?.maxMentalCondition ?? 50;
      updatedPlayer.mentalCondition = Math.min(maxMental, (updatedPlayer.mentalCondition ?? 50) + mentalBonus);
      modifications.push({ stat: 'mental', diff: mentalBonus });
    } else {
      updatedPlayer = applyHappinessChange(updatedPlayer, mentalBonus, 'weekend_bonus', rules || ({} as any), statRules);
      modifications.push({ stat: 'happiness', diff: mentalBonus });
    }

    if (rules?.trackSocial && socialBonus > 0) {
      const maxSoc = advStatRules?.maxSocial ?? 99;
      updatedPlayer.social = Math.min(maxSoc, (updatedPlayer.social || 10) + socialBonus);
      modifications.push({ stat: 'social', diff: socialBonus });
    }

    // Souvenir (Event Curio) roll: 10% per ticket, up to 35%
    const ticketCount = card.ticketCount || 1;
    const souvenirChance = Math.min(0.35, ticketCount * 0.10);
    let acquiredSouvenir: { id: string; name: string; icon: string } | undefined = undefined;

    const ticketType = (card.id.replace('ticket_', '') as 'baseball' | 'theatre' | 'concert');
    const souvenirs = EVENT_SOUVENIRS[ticketType] || EVENT_SOUVENIRS.baseball;
    const souvenirIdx = resolveDecision(replay, `weekend_ticket_souvenir_${updatedPlayer.id}`, () =>
      rng.next() < souvenirChance ? Math.floor(rng.next() * souvenirs.length) : -1
    );
    if (souvenirIdx >= 0) {
      const curioItem = souvenirs[souvenirIdx] || souvenirs[0];
      const existingCurios = updatedPlayer.inventory?.curios ? [...updatedPlayer.inventory.curios] : [];
      const turnNum = turnNumber ?? 1;
      const souvenirId = `${curioItem.id}_${updatedPlayer.id}_t${turnNum}_${existingCurios.length}`;
      const newCurio = {
        id: souvenirId,
        catalogId: curioItem.id,
        name: curioItem.name,
        icon: curioItem.icon,
        flavorText: curioItem.description,
        acquiredWeek: turnNum
      };
      existingCurios.push(newCurio);
      if (!updatedPlayer.inventory) {
        updatedPlayer.inventory = {} as any;
      }
      updatedPlayer.inventory.curios = existingCurios;
      updatedPlayer.inventory.knickKnacks = existingCurios.length;

      acquiredSouvenir = {
        id: newCurio.id,
        name: curioItem.name,
        icon: curioItem.icon
      };
    }

    // Expire all tickets
    if (updatedPlayer.inventory?.tickets) {
      updatedPlayer.inventory.tickets = { baseball: 0, theatre: 0, concert: 0 };
    }

    maintainDecksOnChoice(updatedPlayer, card, cards, rng, replay);
    return finalizeWeekendResult(cost, mentalBonus, acquiredSouvenir);
  }

  // 6b. Handle High-Coffee Weekend Sprints (Advanced 2000)
  if (card.id === 'weekend_cramming_sprint') {
    const physCost = 1;
    const mentalCost = 2;

    if (rules?.usePhysicalMentalConditions) {
      const minPhys = updatedPlayer.minPhysicalCondition ?? advStatRules?.minPhysicalCondition ?? 1;
      updatedPlayer.physicalCondition = Math.max(minPhys, (updatedPlayer.physicalCondition ?? 50) - physCost);
      modifications.push({ stat: 'physical', diff: -physCost });

      const minMental = advStatRules?.minMentalCondition ?? 1;
      updatedPlayer.mentalCondition = Math.max(minMental, (updatedPlayer.mentalCondition ?? 50) - mentalCost);
      modifications.push({ stat: 'mental', diff: -mentalCost });
    }

    // Apply academic progress to active enrolled course
    const enrolledKeys = Object.keys(updatedPlayer.enrolledClasses || {}).filter(k => !k.endsWith('_req'));
    if (enrolledKeys.length > 0) {
      const degreeId = enrolledKeys[0];
      const degreeDef = campaign?.education?.find(e => e.id === degreeId);
      const reqLessons = degreeDef ? calcRequiredLessons(updatedPlayer, degreeDef, rules) : 10;
      const isPercentage = !!rules?.percentageEducation;

      if (isPercentage) {
        const gainPct = (1 / reqLessons) * 100;
        const curProg = updatedPlayer.enrolledClasses[degreeId] || 0;
        const newProg = curProg + gainPct;
        if (newProg >= 99.0) {
          if (!updatedPlayer.degrees.includes(degreeId)) {
            updatedPlayer.degrees = [...updatedPlayer.degrees, degreeId];
          }
          delete updatedPlayer.enrolledClasses[degreeId];
          delete updatedPlayer.enrolledClasses[`${degreeId}_req`];
          updatedPlayer.dependability = Math.min(100, updatedPlayer.dependability + 2);
          modifications.push({ stat: 'dependability', diff: 2 });
        } else {
          updatedPlayer.enrolledClasses[degreeId] = Math.min(100, roundToResolution(newProg, 0.1));
        }
      } else {
        const curLessons = (updatedPlayer.enrolledClasses[degreeId] || 0) + 1;
        if (curLessons >= reqLessons) {
          if (!updatedPlayer.degrees.includes(degreeId)) {
            updatedPlayer.degrees = [...updatedPlayer.degrees, degreeId];
          }
          delete updatedPlayer.enrolledClasses[degreeId];
          delete updatedPlayer.enrolledClasses[`${degreeId}_req`];
          updatedPlayer.dependability = Math.min(100, updatedPlayer.dependability + 2);
          modifications.push({ stat: 'dependability', diff: 2 });
        } else {
          updatedPlayer.enrolledClasses[degreeId] = curLessons;
        }
      }
    }

    maintainDecksOnChoice(updatedPlayer, card, cards, rng, replay);
    return finalizeWeekendResult(0, 0);
  }

  if (card.id === 'weekend_overtime_grind') {
    const physCost = 1;
    const mentalCost = 2;

    if (rules?.usePhysicalMentalConditions) {
      const minPhys = updatedPlayer.minPhysicalCondition ?? advStatRules?.minPhysicalCondition ?? 1;
      updatedPlayer.physicalCondition = Math.max(minPhys, (updatedPlayer.physicalCondition ?? 50) - physCost);
      modifications.push({ stat: 'physical', diff: -physCost });

      const minMental = advStatRules?.minMentalCondition ?? 1;
      updatedPlayer.mentalCondition = Math.max(minMental, (updatedPlayer.mentalCondition ?? 50) - mentalCost);
      modifications.push({ stat: 'mental', diff: -mentalCost });
    }

    const curJob = campaign?.jobs?.find(j => j.id === updatedPlayer.currentJobId);

    updatedPlayer.experience = Math.min(100, (updatedPlayer.experience || 0) + 1);
    modifications.push({ stat: 'experience', diff: 1 });

    updatedPlayer.dependability = Math.min(100, (updatedPlayer.dependability || 0) + 1);
    modifications.push({ stat: 'dependability', diff: 1 });

    if (rules?.useSkills) {
      if (curJob?.tags?.includes('technical')) {
        updatedPlayer.skillTech = Math.min(10, roundToResolution((updatedPlayer.skillTech || 0) + 0.2, 0.05));
        modifications.push({ stat: 'skillTech', diff: 0.2 });
      } else if (curJob?.tags?.includes('middle_management') || curJob?.tags?.includes('executive_management')) {
        updatedPlayer.skillMgmt = Math.min(10, roundToResolution((updatedPlayer.skillMgmt || 0) + 0.2, 0.05));
        modifications.push({ stat: 'skillMgmt', diff: 0.2 });
      }
    }

    maintainDecksOnChoice(updatedPlayer, card, cards, rng, replay);
    return finalizeWeekendResult(0, 0);
  }

  // 7. Regular / Paid Cards
  const rawCost = resolveDecision(replay, `weekend_paid_cost_${updatedPlayer.id}`, () =>
    Math.floor(rng.next() * (card.costMax - card.costMin + 1)) + card.costMin
  );
  const cost = Math.min(rawCost, updatedPlayer.money);
  updatedPlayer.money -= cost;
  if (cost > 0) {
    modifications.push({ stat: 'money', diff: -cost });
  }

  let happinessBonus: number | undefined = undefined;

  if (card.isSpecial) {
    happinessBonus = card.specialBonus || 3;
    if (rules?.usePhysicalMentalConditions) {
      const maxMental = updatedPlayer.mentalConditionMax ?? advStatRules?.maxMentalCondition ?? 50;
      updatedPlayer.mentalCondition = Math.min(maxMental, (updatedPlayer.mentalCondition ?? 50) + happinessBonus);
      modifications.push({ stat: 'mental', diff: happinessBonus });
    } else {
      updatedPlayer = applyHappinessChange(updatedPlayer, happinessBonus, 'weekend_bonus', rules || ({} as any), statRules);
      modifications.push({ stat: 'happiness', diff: happinessBonus });
    }
  } else {
    let bonusModifier = card.potentialBonusMin;
    if (card.potentialBonusMax > card.potentialBonusMin) {
      if (card.tier === 'cheap') {
        bonusModifier = cost >= 15 ? 2 : 1;
      } else if (card.tier === 'medium') {
        bonusModifier = cost >= 40 ? 3 : 2;
      } else if (card.tier === 'expensive') {
        bonusModifier = Math.max(3, Math.min(5, Math.floor(cost / 20)));
      }
    }

    if (bonusModifier > 0 && card.targetStat) {
      if (card.targetStat === 'mental') {
        if (rules?.usePhysicalMentalConditions) {
          const maxMental = updatedPlayer.mentalConditionMax ?? advStatRules?.maxMentalCondition ?? 50;
          updatedPlayer.mentalCondition = Math.min(maxMental, (updatedPlayer.mentalCondition ?? 50) + bonusModifier);
          modifications.push({ stat: 'mental', diff: bonusModifier });
        } else {
          updatedPlayer = applyHappinessChange(updatedPlayer, bonusModifier, 'weekend_bonus', rules || ({} as any), statRules);
          modifications.push({ stat: 'happiness', diff: bonusModifier });
        }
        happinessBonus = bonusModifier;
      } else if (card.targetStat === 'dependability') {
        updatedPlayer.dependability = Math.min(100, (updatedPlayer.dependability || 20) + bonusModifier);
        modifications.push({ stat: 'dependability', diff: bonusModifier });
      } else if (card.targetStat === 'social') {
        if (rules?.trackSocial) {
          const maxSoc = advStatRules?.maxSocial ?? 99;
          updatedPlayer.social = Math.min(maxSoc, (updatedPlayer.social || 10) + bonusModifier);
          modifications.push({ stat: 'social', diff: bonusModifier });
        }
      } else if (card.targetStat === 'physical') {
        if (rules?.usePhysicalMentalConditions) {
          const maxPhysical = updatedPlayer.physicalConditionMax ?? advStatRules?.initialPhysicalMax ?? 50;
          updatedPlayer.physicalCondition = Math.min(maxPhysical, (updatedPlayer.physicalCondition ?? 50) + bonusModifier);
          modifications.push({ stat: 'physical', diff: bonusModifier });
        }
      }
    }
  }

  // Any unused tickets expire
  if (updatedPlayer.inventory?.tickets) {
    updatedPlayer.inventory.tickets = {
      baseball: 0,
      theatre: 0,
      concert: 0
    };
  }

  // Maintain decks
  maintainDecksOnChoice(updatedPlayer, card, cards, rng, replay);

  // Clamp limits if needed
  if (rules?.usePhysicalMentalConditions) {
    const maxPhysical = updatedPlayer.physicalConditionMax ?? advStatRules?.initialPhysicalMax ?? 50;
    const maxMental = updatedPlayer.mentalConditionMax ?? advStatRules?.maxMentalCondition ?? 50;
    updatedPlayer.physicalCondition = Math.min(maxPhysical, updatedPlayer.physicalCondition ?? maxPhysical);
    updatedPlayer.mentalCondition = Math.min(maxMental, updatedPlayer.mentalCondition ?? maxMental);
  }

  return finalizeWeekendResult(cost, happinessBonus);
}

// ─────────────────────────────────────────────────────────────────────────────
// CLASSIC / LEGACY SINGLE-EVENT WEEKEND FALLBACK
// ─────────────────────────────────────────────────────────────────────────────

export function processWeekend(
  player: PlayerState, 
  turnNumber: number, 
  previousPlayerWeekends: string[],
  weekendData: WeekendDef,
  rng: Random,
  rules?: import('./gameState').GameRules,
  campaign?: import('./dataLoader').CampaignBundle,
  replay?: ReplayContext
): PlayerState {
  let newPlayer: PlayerState = { ...player, inventory: { ...player.inventory, tickets: { ...player.inventory.tickets } } };
  
  let weekendEvent: GameEvent | null = null;
  let priceType: 'cheap' | 'medium' | 'expensive' = 'cheap';
  let happinessBonus: number | undefined = undefined;



  // 1. Tickets
  if (player.inventory.tickets.baseball > 0 && weekendData.ticketWeekends.baseball) {
    weekendEvent = { key: 'events.weekend.ticket_baseball' };
    newPlayer.inventory.tickets.baseball--;
    priceType = 'medium';
  } else if (player.inventory.tickets.theatre > 0 && weekendData.ticketWeekends.theatre) {
    weekendEvent = { key: 'events.weekend.ticket_theatre' };
    newPlayer.inventory.tickets.theatre--;
    priceType = 'medium';
  } else if (player.inventory.tickets.concert > 0 && weekendData.ticketWeekends.concert) {
    weekendEvent = { key: 'events.weekend.ticket_concert' };
    newPlayer.inventory.tickets.concert--;
    priceType = 'medium';
  } 
  // 2. Durables & 3. Random Weekends
  else {
    const decision = resolveDecision(replay, `weekend_classic_event_${player.id}`, () => {
      if (rules?.exactSierraRules) {
        const earlierWeekends = previousPlayerWeekends.filter(key => !key.startsWith('events.weekend.ticket_'));
        return pickSierraWeekend(player, turnNumber, earlierWeekends[earlierWeekends.length - 1], campaign, rng);
      }
      let selectedEvent: GameEvent | null = null;
      let selectedPriceType: 'cheap' | 'medium' | 'expensive' = 'cheap';
      let selectedBonus: number | undefined = undefined;

      let triggeredDurableWeekend = false;
      const shuffledAppliances = rng.shuffle(newPlayer.inventory.appliances);
      
      for (const app of shuffledAppliances) {
        if (app.isBroken) continue;
        if (app.id === 'vcr') {
          const isAnyTv = (id: string) => id === 'color_tv' || id === 'bw_tv' || id === 'crt_tv' || id === 'plasma_tv';
          const hasTv = newPlayer.inventory.appliances.some(a => isAnyTv(a.id) && !a.isBroken);
          if (!hasTv) continue;
        }
        if (weekendData.durableWeekends[app.id]) {
          if (rng.next() < 0.20) {
            const candidateEvent = { key: `events.weekend.durable_${app.id}` };
            if (!previousPlayerWeekends.includes(candidateEvent.key)) {
              selectedEvent = candidateEvent;
              selectedPriceType = 'cheap';
              triggeredDurableWeekend = true;
              break;
            }
          }
        }
      }

      if (!triggeredDurableWeekend) {
        let chosenIndex = -1;
        let attempts = 0;
        while (attempts < 100) {
          const count = weekendData?.randomWeekends?.length || 0;
          chosenIndex = Math.floor(rng.next() * count);
          const candidateKey = `events.weekend.random_${chosenIndex}`;
          if (!previousPlayerWeekends.includes(candidateKey)) {
            break;
          }
          attempts++;
        }
        
        selectedEvent = { key: `events.weekend.random_${chosenIndex}` };
        
        if (chosenIndex < 28) {
          selectedPriceType = 'cheap';
        } else if (chosenIndex < 35) {
          selectedPriceType = 'medium';
        } else {
          selectedPriceType = turnNumber >= 8 ? 'expensive' : 'medium';
        }

        if (chosenIndex === 41) {
          selectedBonus = Math.floor(rng.next() * 3) + 2;
        }
      }

      return {
        weekendEvent: selectedEvent!,
        priceType: selectedPriceType,
        happinessBonus: selectedBonus
      };
    });

    weekendEvent = decision.weekendEvent;
    priceType = decision.priceType;
    happinessBonus = decision.happinessBonus;
  }

  if (rules?.exactSierraRules) {
    // One outing uses up every ticket of its kind
    for (const kind of ['baseball', 'theatre', 'concert'] as const) {
      if (weekendEvent?.key === `events.weekend.ticket_${kind}`) newPlayer.inventory.tickets[kind] = 0;
    }
  }

  const cost = getWeekendCost(priceType, newPlayer.money, rng, replay, player.id);
  newPlayer.money -= cost;

  if (happinessBonus !== undefined) {
    newPlayer = applyHappinessChange(newPlayer, happinessBonus, 'weekend_bonus', rules || ({} as any), campaign?.config.statRules);
  }

  if (rules?.usePhysicalMentalConditions) {
    const statRules = isAdvancedStatRules(campaign?.config.statRules) ? campaign?.config.statRules : undefined;
    const maxPhysical = newPlayer.physicalConditionMax ?? statRules?.initialPhysicalMax ?? 50;
    const maxMental = newPlayer.mentalConditionMax ?? statRules?.maxMentalCondition ?? 50;

    newPlayer.physicalCondition = Math.min(maxPhysical, newPlayer.physicalCondition ?? maxPhysical);
    newPlayer.mentalCondition = Math.min(maxMental, newPlayer.mentalCondition ?? maxMental);
  }

  newPlayer.weekendResult = {
    event: weekendEvent!,
    cost,
    happinessBonus
  };

  return newPlayer;
}

