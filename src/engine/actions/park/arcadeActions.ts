import type { GameEvent, MiniGameState, PlayerState, StatModification } from '../../gameState';
import type { ActionHandlerResult, ReducerContext } from '../types';
import { spendHours } from '../../timeManager';
import { requireAdvancedStatRules, requireConfig, type GameRules } from '../../rules';
import { resolveDecision, type ReplayContext } from '../../replayTypes';
import { roundToResolution } from '../../statMath';
import {
  ARCADE_ENCOUNTER_CARDS,
  ARCADE_GLITCH_CARD,
  applyParkCardEffects,
  chooseBestParkCard,
  scaleCashWithMinimum,
  scaleParkCard,
  scaleStatWithMinimum,
  shuffleArray,
} from './parkCards';

export interface ArcadeBaseline {
  playsBefore: number;
  actualHours: number;
  cashCost: number;
  mentalDelta: number;
  physDelta: number;
  socialDelta: number;
  happyDelta: number;
  isPartial: boolean;
}

/**
 * Computes baseline time, cash cost, and stat modifiers for playing the arcade,
 * shared between the engine reducer and UI previews.
 */
export function getArcadeBaseline(
  player: PlayerState,
  rules: Partial<GameRules> | undefined,
  costHours: number = 2
): ArcadeBaseline {
  const playsBefore = player.turnFlags?.arcadePlaysThisTurn || 0;
  const allowPartial = Boolean(rules?.allowPartialHours || rules?.proportionalDivisibleActions);
  const actualHours = allowPartial && player.hoursRemaining > 0
    ? Math.min(costHours, player.hoursRemaining)
    : costHours;
  const ratio = costHours > 0 ? actualHours / costHours : 1;
  const isPartial = Boolean(rules?.proportionalDivisibleActions && actualHours < costHours);
  const cashCost = isPartial ? scaleCashWithMinimum(8, ratio) : 8;
  const conditionRes = rules?.conditionResolution ?? 0.5;

  let rawMental = 0;
  let rawPhys = 0;
  let rawSocial = 0;
  let rawHappy = 0;

  if (rules?.usePhysicalMentalConditions) {
    if (playsBefore === 0) {
      rawMental = 2;
      rawSocial = rules.trackSocial ? 1 : 0;
    } else if (playsBefore === 1) {
      rawMental = 1;
      rawPhys = -0.5;
    } else {
      rawPhys = -1;
    }
  } else if (playsBefore === 0) {
    rawHappy = 2;
  }

  return {
    playsBefore,
    actualHours,
    cashCost,
    mentalDelta: isPartial ? scaleStatWithMinimum(rawMental, ratio, conditionRes) : rawMental,
    physDelta: isPartial ? scaleStatWithMinimum(rawPhys, ratio, conditionRes) : rawPhys,
    socialDelta: isPartial ? scaleStatWithMinimum(rawSocial, ratio, conditionRes) : rawSocial,
    happyDelta: isPartial ? scaleStatWithMinimum(rawHappy, ratio, conditionRes) : rawHappy,
    isPartial
  };
}

/**
 * Draws arcade cabinet encounter cards (80% 2-card choice, 20% mild glitch) on every play.
 */
function resolveArcadeEncounter(
  player: PlayerState,
  playsThisTurn: number,
  isPartial: boolean,
  ratio: number,
  conditionRes: number,
  context: ReducerContext,
  replayContext?: ReplayContext
): { nextPlayer: PlayerState; extraLog?: GameEvent } {
  const nextPlayer = player;
  const effectiveReplay: ReplayContext = replayContext ?? {
    inDecisions: context.engineDecisions || [],
    outDecisions: []
  };
  const keySuffix = playsThisTurn === 0 ? '' : `_${playsThisTurn}`;

  const isGlitch = resolveDecision(
    effectiveReplay,
    `arcade_glitch_${nextPlayer.id}_${context.turn}${keySuffix}`,
    () => context.rng.next() < 0.20
  );

  if (isGlitch) {
    // Bad events always apply at full strength (no partial-hour scaling)
    const glitchCard = structuredClone(ARCADE_GLITCH_CARD);
    if (nextPlayer.isAi) {
      const res = applyParkCardEffects(nextPlayer, glitchCard, context);
      return {
        nextPlayer: res.nextPlayer,
        extraLog: {
          key: 'action.arcade.glitch',
          params: { title: glitchCard.title, desc: glitchCard.description },
          modifications: res.modifications
        }
      };
    }
    const miniGameState: MiniGameState = {
      gameType: 'arcade_encounter',
      title: '👾 Arcade Glitch!',
      subtitle: 'A cabinet hiccupped near the end of your run:',
      options: [glitchCard]
    };
    nextPlayer.pendingMiniGame = miniGameState;
    nextPlayer.pendingAppraisalDilemma = miniGameState;
    return { nextPlayer };
  }

  const pool = shuffleArray(
    ARCADE_ENCOUNTER_CARDS,
    context.rng,
    effectiveReplay,
    `arcade_draw_${nextPlayer.id}_${context.turn}${keySuffix}`
  );
  const picked = pool.slice(0, 2).map(card => {
    const cloned = structuredClone(card);
    return isPartial ? scaleParkCard(cloned, ratio, conditionRes) : cloned;
  });

  if (nextPlayer.isAi) {
    const bestIdx = chooseBestParkCard(picked);
    const chosenCard = picked[bestIdx] || picked[0];
    const res = applyParkCardEffects(nextPlayer, chosenCard, context);
    return {
      nextPlayer: res.nextPlayer,
      extraLog: {
        key: 'action.arcade.cardResolved',
        params: { title: chosenCard.title, desc: chosenCard.description },
        modifications: res.modifications
      }
    };
  }

  const miniGameState: MiniGameState = {
    gameType: 'arcade_encounter',
    title: '🕹️ Pirate Arcade Corner',
    subtitle: 'Pick a cabinet to finish your session:',
    options: picked
  };
  nextPlayer.pendingMiniGame = miniGameState;
  nextPlayer.pendingAppraisalDilemma = miniGameState;
  return { nextPlayer };
}

export function handlePlayArcadeAction(
  player: PlayerState,
  _action: { type: 'play_arcade' },
  context: ReducerContext,
  replayContext?: ReplayContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  const costHours = 2;
  const allowPartial = Boolean(context.rules.allowPartialHours || context.rules.proportionalDivisibleActions);

  if (nextPlayer.hoursRemaining <= 0 || (!allowPartial && nextPlayer.hoursRemaining < costHours)) {
    return { nextPlayer, actionLog: { key: 'action.error.notEnoughTime' } };
  }

  const baseline = getArcadeBaseline(nextPlayer, context.rules, costHours);
  const { playsBefore: playsThisTurn, actualHours, cashCost, isPartial } = baseline;
  const ratio = actualHours / costHours;

  if (nextPlayer.money < cashCost) {
    return { nextPlayer, actionLog: { key: 'action.error.notEnoughMoney' } };
  }

  nextPlayer = spendHours(nextPlayer, actualHours);
  nextPlayer.money -= cashCost;

  nextPlayer.turnFlags = {
    ...nextPlayer.turnFlags,
    arcadePlaysThisTurn: playsThisTurn + 1
  };

  const conditionRes = context.rules.conditionResolution ?? 0.5;

  if (context.rules.usePhysicalMentalConditions) {
    const statRules = requireAdvancedStatRules(context.campaign.config.statRules);
    const maxMental = nextPlayer.mentalConditionMax ?? requireConfig(statRules.maxMentalCondition, 'statRules.maxMentalCondition');
    const startingMental = requireConfig(statRules.startingMentalCondition, 'statRules.startingMentalCondition');
    const startingPhys = requireConfig(statRules.startingPhysicalCondition, 'statRules.startingPhysicalCondition');
    const minPhys = requireConfig(statRules.minPhysicalCondition, 'statRules.minPhysicalCondition');
    const maxSocial = requireConfig(statRules.maxSocial, 'statRules.maxSocial');
    const startingSocial = requireConfig(statRules.startingSocial, 'statRules.startingSocial');
    const modifications: StatModification[] = [{ stat: 'money', diff: -cashCost }];

    if (baseline.mentalDelta > 0) {
      nextPlayer.mentalCondition = Math.min(maxMental, roundToResolution((nextPlayer.mentalCondition ?? startingMental) + baseline.mentalDelta, conditionRes));
      modifications.push({ stat: 'mental', diff: baseline.mentalDelta });
    }
    if (baseline.socialDelta > 0) {
      nextPlayer.social = Math.min(maxSocial, roundToResolution((nextPlayer.social ?? startingSocial) + baseline.socialDelta, conditionRes));
      modifications.push({ stat: 'social', diff: baseline.socialDelta });
    }
    if (baseline.physDelta < 0) {
      nextPlayer.physicalCondition = Math.max(minPhys, roundToResolution((nextPlayer.physicalCondition ?? startingPhys) + baseline.physDelta, conditionRes));
      modifications.push({ stat: 'physical', diff: baseline.physDelta });
    }

    const actionLogs: GameEvent[] = [{
      key: 'action.arcade.played',
      modifications
    }];

    const encounterRes = resolveArcadeEncounter(nextPlayer, playsThisTurn, isPartial, ratio, conditionRes, context, replayContext);
    nextPlayer = encounterRes.nextPlayer;
    if (encounterRes.extraLog) actionLogs.push(encounterRes.extraLog);

    return {
      nextPlayer,
      actionLog: actionLogs.length === 1 ? actionLogs[0] : actionLogs
    };
  }

  // Classic rules (usePhysicalMentalConditions is false)
  const modifications: StatModification[] = [{ stat: 'money', diff: -cashCost }];
  if (baseline.happyDelta > 0) {
    nextPlayer.happiness = Math.min(100, roundToResolution(nextPlayer.happiness + baseline.happyDelta, conditionRes));
    modifications.push({ stat: 'happiness', diff: baseline.happyDelta });
  }

  const actionLogs: GameEvent[] = [{
    key: 'action.arcade.played',
    modifications
  }];

  const encounterRes = resolveArcadeEncounter(nextPlayer, playsThisTurn, isPartial, ratio, conditionRes, context, replayContext);
  nextPlayer = encounterRes.nextPlayer;
  if (encounterRes.extraLog) actionLogs.push(encounterRes.extraLog);

  return {
    nextPlayer,
    actionLog: actionLogs.length === 1 ? actionLogs[0] : actionLogs
  };
}
