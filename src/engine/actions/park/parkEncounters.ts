import type { GameEvent, MiniGameState, PlayerState } from '../../gameState';
import type { ReducerContext } from '../types';
import type { GameRules } from '../../rules';
import { resolveDecision, type ReplayContext } from '../../replayTypes';
import {
  PARK_HAZARD_CARDS,
  PARK_OUTFIT_MUGGING_CARDS,
  applyParkCardEffects,
  chooseBestParkCard,
  drawParkCards,
  resolveParkMuggingCard,
  scaleParkCard,
} from './parkCards';

export interface ParkEncounterOdds {
  outfitTier: 'dress' | 'business' | null;
  outfitMuggingChance: number;
  hazardChance: number;
  goodChance: number;
  totalBadChance: number;
  totalMuggingChance: number;
}

export type ParkEncounterOutcome = 'mugging' | 'hazard' | 'good';

/**
 * Computes park encounter/hazard/mugging probabilities.
 * Outfit-based mugging bonuses (+5pp Dress, +10pp Business) apply only when `enableParkSystem` is enabled.
 */
export function getParkEncounterOdds(
  player: PlayerState,
  rules?: Partial<GameRules>
): ParkEncounterOdds {
  const enablePark = Boolean(rules?.enableParkSystem);
  const selected = player.inventory?.selectedClothes;
  const outfitTier: 'dress' | 'business' | null = enablePark
    ? (selected === 'dress' ? 'dress' : (selected === 'business' ? 'business' : null))
    : null;
  const outfitMuggingChance = outfitTier === 'business' ? 0.10 : (outfitTier === 'dress' ? 0.05 : 0);
  const hazardChance = 0.25;
  const goodChance = Number((1 - hazardChance - outfitMuggingChance).toFixed(4));
  const totalBadChance = Number((hazardChance + outfitMuggingChance).toFixed(4));
  const totalMuggingChance = Number((outfitMuggingChance + hazardChance / PARK_HAZARD_CARDS.length).toFixed(4));
  return {
    outfitTier,
    outfitMuggingChance,
    hazardChance,
    goodChance,
    totalBadChance,
    totalMuggingChance
  };
}

function rollParkEncounterOutcome(
  replayContext: ReplayContext,
  decisionKey: string,
  rng: { next: () => number },
  odds: ParkEncounterOdds
): ParkEncounterOutcome {
  const raw = resolveDecision<ParkEncounterOutcome | boolean>(
    replayContext,
    decisionKey,
    () => {
      const r = rng.next();
      if (odds.outfitMuggingChance > 0 && r < odds.outfitMuggingChance) {
        return 'mugging';
      }
      if (r < odds.outfitMuggingChance + odds.hazardChance) {
        return 'hazard';
      }
      return 'good';
    }
  );
  if (raw === true) return 'hazard';
  if (raw === false) return 'good';
  return raw;
}

export function resolveParkEncounterBranch(params: {
  player: PlayerState;
  deckType: 'relax' | 'workout';
  badDecisionKey: string;
  hazardPrefix: string;
  goodPrefix: string;
  hazardSubtitle: string;
  goodTitle: string;
  goodSubtitle: string;
  ratio: number;
  actualHours: number;
  costHours: number;
  conditionRes: number;
  context: ReducerContext;
  replayContext: ReplayContext;
  actionLogs: GameEvent[];
}): PlayerState {
  const {
    deckType,
    badDecisionKey,
    hazardPrefix,
    goodPrefix,
    hazardSubtitle,
    goodTitle,
    goodSubtitle,
    ratio,
    actualHours,
    costHours,
    conditionRes,
    context,
    replayContext,
    actionLogs
  } = params;
  let nextPlayer = params.player;
  const scalePartial = Boolean(context.rules.proportionalDivisibleActions && actualHours < costHours);
  const odds = getParkEncounterOdds(nextPlayer, context.rules);
  const outcome = rollParkEncounterOutcome(replayContext, badDecisionKey, context.rng, odds);

  if (outcome === 'mugging' && odds.outfitTier) {
    // Bad events always apply at full strength (no partial-hour scaling)
    const muggingCard = resolveParkMuggingCard(
      PARK_OUTFIT_MUGGING_CARDS[odds.outfitTier],
      nextPlayer,
      odds.outfitTier
    );

    if (nextPlayer.isAi) {
      const res = applyParkCardEffects(nextPlayer, muggingCard, context);
      nextPlayer = res.nextPlayer;
      actionLogs.push({
        key: 'events.park.hazard',
        params: { title: muggingCard.title, desc: muggingCard.description },
        modifications: res.modifications
      });
    } else {
      const miniGameState: MiniGameState = {
        gameType: 'park_hazard',
        title: 'Park Mugging!',
        subtitle: 'Your upscale outfit attracted unwanted attention:',
        options: [muggingCard]
      };
      nextPlayer.pendingMiniGame = miniGameState;
      nextPlayer.pendingAppraisalDilemma = miniGameState;
    }
    return nextPlayer;
  }

  if (outcome === 'hazard' || outcome === 'mugging') {
    const { cards: [hazardCard], updatedDecks } = drawParkCards(
      nextPlayer,
      'hazard',
      1,
      context,
      hazardPrefix,
      replayContext
    );
    nextPlayer.parkDecks = updatedDecks;
    // Bad events always apply at full strength (no partial-hour scaling)

    if (nextPlayer.isAi) {
      const res = applyParkCardEffects(nextPlayer, hazardCard, context);
      nextPlayer = res.nextPlayer;
      actionLogs.push({
        key: 'events.park.hazard',
        params: { title: hazardCard.title, desc: hazardCard.description },
        modifications: res.modifications
      });
    } else {
      const miniGameState: MiniGameState = {
        gameType: 'park_hazard',
        title: 'Park Hazard!',
        subtitle: hazardSubtitle,
        options: [hazardCard]
      };
      nextPlayer.pendingMiniGame = miniGameState;
      nextPlayer.pendingAppraisalDilemma = miniGameState;
    }
    return nextPlayer;
  }

  const { cards: rawCards, updatedDecks } = drawParkCards(
    nextPlayer,
    deckType,
    3,
    context,
    goodPrefix,
    replayContext
  );
  nextPlayer.parkDecks = updatedDecks;

  const cards = scalePartial ? rawCards.map(c => scaleParkCard(c, ratio, conditionRes)) : rawCards;

  if (nextPlayer.isAi) {
    const bestIdx = chooseBestParkCard(cards);
    const chosenCard = cards[bestIdx];
    const res = applyParkCardEffects(nextPlayer, chosenCard, context);
    nextPlayer = res.nextPlayer;
    actionLogs.push({
      key: 'action.park.cardResolved',
      params: { title: chosenCard.title },
      modifications: res.modifications
    });
  } else {
    const miniGameState: MiniGameState = {
      gameType: 'park_encounter',
      title: goodTitle,
      subtitle: goodSubtitle,
      options: cards
    };
    nextPlayer.pendingMiniGame = miniGameState;
    nextPlayer.pendingAppraisalDilemma = miniGameState;
    actionLogs.push({
      key: 'action.park.cardsDrawn',
      params: { count: cards.length }
    });
  }
  return nextPlayer;
}
