import type { PlayerState, StatModification, GameEvent } from '../gameState';
import type { ReducerContext, ActionHandlerResult } from './types';
import { spendHours } from '../timeManager';
import { requireAdvancedStatRules, requireConfig, type GameRules } from '../rules';
import { resolveDecision, type ReplayContext } from '../replayTypes';
import { roundToResolution } from '../statMath';
import { formatHours } from '../math/formatters';
import { scaleStatWithMinimum } from './park/parkCards';
import { resolveParkEncounterBranch } from './park/parkEncounters';

export {
  ARCADE_ENCOUNTER_CARDS,
  ARCADE_GLITCH_CARD,
  PARK_RELAX_CARDS,
  PARK_WORKOUT_CARDS,
  PARK_HAZARD_CARDS,
  PARK_OUTFIT_MUGGING_CARDS,
  resolveParkMuggingCard,
  chooseBestParkCard,
  applyParkCardEffects,
  scaleParkCard,
  drawParkCards,
} from './park/parkCards';

export {
  type ParkEncounterOdds,
  type ParkEncounterOutcome,
  getParkEncounterOdds,
} from './park/parkEncounters';

export {
  type ArcadeBaseline,
  getArcadeBaseline,
  handlePlayArcadeAction,
} from './park/arcadeActions';

export interface ParkWorkoutBaseline {
  workoutsBefore: number;
  maxPhysGain: number;
  physCost: number;
  mentalDelta: number;
}

/**
 * Computes baseline conditioning modifiers for a park workout session.
 * Every session grants +1 Max Physical (up to globalMax), while Physical cost (1 + n)
 * and Mental cost (n) escalate by 1 each session within a turn, with a +2 Mental on-first bonus.
 */
export function getParkWorkoutBaseline(
  player: PlayerState,
  rules: Partial<GameRules> | undefined,
  statRules: { initialPhysicalMax: number; globalMaxPhysicalCondition: number } | undefined,
  actualHours: number = 3,
  costHours: number = 3
): ParkWorkoutBaseline {
  const workoutsBefore = player.turnFlags?.parkWorkoutsThisTurn || 0;
  const conditionRes = rules?.conditionResolution ?? 0.5;
  const ratio = costHours > 0 ? actualHours / costHours : 1;
  const scalePartial = Boolean(rules?.proportionalDivisibleActions && actualHours < costHours);

  const rawMaxBoost = scalePartial ? roundToResolution(1 * ratio, conditionRes) : 1;
  const curMax = player.physicalConditionMax ?? statRules?.initialPhysicalMax;
  const globalMax = statRules?.globalMaxPhysicalCondition;
  const maxPhysGain = (curMax !== undefined && globalMax !== undefined)
    ? Math.min(Math.max(0, roundToResolution(globalMax - curMax, conditionRes)), rawMaxBoost)
    : rawMaxBoost;

  const rawPhysCost = 1 + workoutsBefore;
  const physCost = scalePartial
    ? scaleStatWithMinimum(rawPhysCost, ratio, conditionRes)
    : rawPhysCost;

  const rawMentalDelta = workoutsBefore === 0 ? 2 : -workoutsBefore;
  const mentalDelta = scalePartial
    ? scaleStatWithMinimum(rawMentalDelta, ratio, conditionRes)
    : rawMentalDelta;

  return { workoutsBefore, maxPhysGain, physCost, mentalDelta };
}

export function handleRelaxParkAction(
  player: PlayerState,
  _action: { type: 'relax_park' } | { type: 'stroll_park' } | { type: 'rest_bench' },
  context: ReducerContext,
  replayContext?: ReplayContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  const costHours = 3;
  const allowPartial = Boolean(context.rules.allowPartialHours || context.rules.proportionalDivisibleActions);
  if (nextPlayer.hoursRemaining <= 0 || (!allowPartial && nextPlayer.hoursRemaining < costHours)) {
    return { nextPlayer, actionLog: { key: 'action.error.notEnoughTime' } };
  }

  const actualHours = Math.min(costHours, nextPlayer.hoursRemaining);
  const ratio = actualHours / costHours;
  nextPlayer = spendHours(nextPlayer, actualHours);

  const relaxes = nextPlayer.turnFlags?.parkRelaxesThisTurn || 0;
  nextPlayer.turnFlags = {
    ...nextPlayer.turnFlags,
    parkRelaxesThisTurn: relaxes + 1,
    parkStrollsThisTurn: (nextPlayer.turnFlags?.parkStrollsThisTurn || 0) + 1,
    parkBenchesThisTurn: (nextPlayer.turnFlags?.parkBenchesThisTurn || 0) + 1
  };

  const actionLogs: GameEvent[] = [];
  const effectiveReplay: ReplayContext = replayContext ?? {
    inDecisions: context.engineDecisions || [],
    outDecisions: []
  };
  const enableEncounters = Boolean(context.rules.enableParkSystem ?? context.rules.usePhysicalMentalConditions);

  // Apply deterministic baseline rest
  if (context.rules.usePhysicalMentalConditions) {
    const statRules = requireAdvancedStatRules(context.campaign.config.statRules);
    const maxPhys = nextPlayer.physicalConditionMax ?? requireConfig(statRules.initialPhysicalMax, 'statRules.initialPhysicalMax');
    const maxMental = nextPlayer.mentalConditionMax ?? requireConfig(statRules.maxMentalCondition, 'statRules.maxMentalCondition');
    const startingPhys = requireConfig(statRules.startingPhysicalCondition, 'statRules.startingPhysicalCondition');
    const startingMental = requireConfig(statRules.startingMentalCondition, 'statRules.startingMentalCondition');
    const conditionRes = context.rules.conditionResolution ?? 0.5;

    let physGain = 0;
    let mentalGain = 0;
    if (relaxes === 0) {
      physGain = 3;
      mentalGain = 3;
    } else if (relaxes === 1) {
      physGain = 1;
      mentalGain = 1;
    }

    if (context.rules.proportionalDivisibleActions && actualHours < costHours) {
      if (physGain > 0) physGain = Math.max(conditionRes, roundToResolution(physGain * ratio, conditionRes));
      if (mentalGain > 0) mentalGain = Math.max(conditionRes, roundToResolution(mentalGain * ratio, conditionRes));
    }

    if (physGain > 0) {
      nextPlayer.physicalCondition = Math.min(maxPhys, (nextPlayer.physicalCondition ?? startingPhys) + physGain);
    }
    if (mentalGain > 0) {
      nextPlayer.mentalCondition = Math.min(maxMental, (nextPlayer.mentalCondition ?? startingMental) + mentalGain);
    }

    const mods: StatModification[] = [];
    if (physGain > 0) mods.push({ stat: 'physical', diff: physGain });
    if (mentalGain > 0) mods.push({ stat: 'mental', diff: mentalGain });

    actionLogs.push({
      key: relaxes === 0 ? 'action.park.relax' : (relaxes === 1 ? 'action.park.relaxDiminished' : 'action.park.relaxExhausted'),
      modifications: mods
    });
  } else {
    let hapGain = 0;
    let relGain = 0;
    if (relaxes === 0) {
      hapGain = 2;
      relGain = 2;
    } else if (relaxes === 1) {
      hapGain = 1;
      relGain = 1;
    }

    if (context.rules.proportionalDivisibleActions && actualHours < costHours) {
      if (hapGain > 0) hapGain = Math.max(0.5, roundToResolution(hapGain * ratio, 0.5));
      if (relGain > 0) relGain = Math.max(0.5, roundToResolution(relGain * ratio, 0.5));
    }

    if (hapGain > 0) nextPlayer.happiness = Math.min(100, nextPlayer.happiness + hapGain);
    if (relGain > 0) nextPlayer.relaxation = Math.min(100, nextPlayer.relaxation + relGain);

    const mods: StatModification[] = [];
    if (hapGain > 0) mods.push({ stat: 'happiness', diff: hapGain });
    if (relGain > 0) mods.push({ stat: 'relaxation', diff: relGain });

    actionLogs.push({
      key: relaxes === 0 ? 'action.park.relax' : (relaxes === 1 ? 'action.park.relaxDiminished' : 'action.park.relaxExhausted'),
      modifications: mods
    });
  }

  if (!enableEncounters) {
    return { nextPlayer, actionLog: actionLogs[0] };
  }

  const conditionRes = context.rules.conditionResolution ?? 0.5;
  const isPartial = Boolean(context.rules.proportionalDivisibleActions && actualHours < costHours);
  nextPlayer = resolveParkEncounterBranch({
    player: nextPlayer,
    deckType: 'relax',
    badDecisionKey: `park_roll_bad_${nextPlayer.id}_${context.turn}_${relaxes}`,
    hazardPrefix: `park_hazard_${nextPlayer.id}_${context.turn}_${relaxes}`,
    goodPrefix: `park_relax_${nextPlayer.id}_${context.turn}_${relaxes}`,
    hazardSubtitle: 'An unexpected incident interrupted your visit:',
    goodTitle: 'Park Encounter',
    goodSubtitle: isPartial
      ? `Quick Park Visit (${formatHours(actualHours)}h / 3h) - Proportional Effects:`
      : 'Choose how to spend your time in the park:',
    ratio,
    actualHours,
    costHours,
    conditionRes,
    context,
    replayContext: effectiveReplay,
    actionLogs
  });

  return {
    nextPlayer,
    actionLog: actionLogs.length === 1 ? actionLogs[0] : actionLogs
  };
}

export function handleWorkoutParkAction(
  player: PlayerState,
  _action: { type: 'workout_park' } | { type: 'jog_park' },
  context: ReducerContext,
  replayContext?: ReplayContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  const costHours = 3;
  const allowPartial = Boolean(context.rules.allowPartialHours || context.rules.proportionalDivisibleActions);
  if (nextPlayer.hoursRemaining <= 0 || (!allowPartial && nextPlayer.hoursRemaining < costHours)) {
    return { nextPlayer, actionLog: { key: 'action.error.notEnoughTime' } };
  }

  const advStatRules = context.rules.usePhysicalMentalConditions
    ? requireAdvancedStatRules(context.campaign.config.statRules)
    : undefined;
  const startingPhys = advStatRules
    ? requireConfig(advStatRules.startingPhysicalCondition, 'statRules.startingPhysicalCondition')
    : 50;
  const startingMental = advStatRules
    ? requireConfig(advStatRules.startingMentalCondition, 'statRules.startingMentalCondition')
    : 50;

  if (context.rules.usePhysicalMentalConditions && (nextPlayer.physicalCondition ?? startingPhys) < 15) {
    return { nextPlayer, actionLog: { key: 'action.error.tooPhysicallyExhausted' } };
  }

  const actualHours = Math.min(costHours, nextPlayer.hoursRemaining);
  const ratio = actualHours / costHours;
  nextPlayer = spendHours(nextPlayer, actualHours);

  const workouts = nextPlayer.turnFlags?.parkWorkoutsThisTurn || 0;
  nextPlayer.turnFlags = {
    ...nextPlayer.turnFlags,
    parkWorkoutsThisTurn: workouts + 1,
    parkJogsThisTurn: (nextPlayer.turnFlags?.parkJogsThisTurn || 0) + 1
  };

  const actionLogs: GameEvent[] = [];
  const effectiveReplay: ReplayContext = replayContext ?? {
    inDecisions: context.engineDecisions || [],
    outDecisions: []
  };
  const enableEncounters = Boolean(context.rules.enableParkSystem ?? context.rules.usePhysicalMentalConditions);
  const conditionRes = context.rules.conditionResolution ?? 0.5;

  const phys = nextPlayer.physicalCondition ?? startingPhys;
  const mental = nextPlayer.mentalCondition ?? startingMental;
  let hadFatigueMistake = false;

  if (context.rules.usePhysicalMentalConditions && (phys < 20 || mental < 20)) {
    const mistakeChance = Math.min(
      0.60,
      Math.max(0, (20 - phys) * 0.05) + Math.max(0, (20 - mental) * 0.05)
    );
    hadFatigueMistake = resolveDecision(
      effectiveReplay,
      `park_workout_fatigue_${nextPlayer.id}_${context.turn}_${workouts}`,
      () => context.rng.next() < mistakeChance
    );
  }

  if (hadFatigueMistake) {
    const minPhys = advStatRules
      ? requireConfig(advStatRules.minPhysicalCondition, 'statRules.minPhysicalCondition')
      : 1;
    nextPlayer.physicalCondition = Math.max(minPhys, phys - 2);
    actionLogs.push({
      key: 'action.park.workoutPulledMuscle',
      modifications: [{ stat: 'physical', diff: -2 }]
    });
    return { nextPlayer, actionLog: actionLogs[0] };
  }

  if (context.rules.usePhysicalMentalConditions && advStatRules) {
    const initMaxPhys = requireConfig(advStatRules.initialPhysicalMax, 'statRules.initialPhysicalMax');
    const globalMax = requireConfig(advStatRules.globalMaxPhysicalCondition, 'statRules.globalMaxPhysicalCondition');
    const defaultMaxMental = requireConfig(advStatRules.maxMentalCondition, 'statRules.maxMentalCondition');
    const minPhys = requireConfig(advStatRules.minPhysicalCondition, 'statRules.minPhysicalCondition');
    const minMental = requireConfig(advStatRules.minMentalCondition, 'statRules.minMentalCondition');
    const curMax = nextPlayer.physicalConditionMax ?? initMaxPhys;

    const baseline = getParkWorkoutBaseline(
      player,
      context.rules,
      { initialPhysicalMax: initMaxPhys, globalMaxPhysicalCondition: globalMax },
      actualHours,
      costHours
    );

    if (baseline.maxPhysGain > 0) {
      nextPlayer.physicalConditionMax = curMax + baseline.maxPhysGain;
    }

    const effectivePhysMax = nextPlayer.physicalConditionMax ?? initMaxPhys;
    const effectiveMentalMax = nextPlayer.mentalConditionMax ?? defaultMaxMental;
    nextPlayer.physicalCondition = Math.max(minPhys, Math.min(effectivePhysMax, phys - baseline.physCost));
    nextPlayer.mentalCondition = Math.max(minMental, Math.min(effectiveMentalMax, mental + baseline.mentalDelta));

    const mods: StatModification[] = [
      { stat: 'physical', diff: -baseline.physCost },
      ...(baseline.mentalDelta !== 0 ? [{ stat: 'mental' as const, diff: baseline.mentalDelta }] : [])
    ];
    if (baseline.maxPhysGain > 0) mods.push({ stat: 'maxPhysical', diff: baseline.maxPhysGain });

    actionLogs.push({
      key: workouts === 0 ? 'action.park.workout' : 'action.park.workoutOvertraining',
      modifications: mods
    });
  } else if (workouts > 0) {
    let relCost = workouts;
    if (context.rules.proportionalDivisibleActions && actualHours < costHours) {
      relCost = Math.max(0.5, roundToResolution(relCost * ratio, 0.5));
    }
    nextPlayer.relaxation = Math.max(0, nextPlayer.relaxation - relCost);
    actionLogs.push({
      key: 'action.park.workoutOvertraining',
      modifications: [{ stat: 'relaxation', diff: -relCost }]
    });
  } else {
    let relGain = 2;
    let hapCost = 1;
    if (context.rules.proportionalDivisibleActions && actualHours < costHours) {
      relGain = Math.max(0.5, roundToResolution(relGain * ratio, 0.5));
      hapCost = Math.max(0.5, roundToResolution(hapCost * ratio, 0.5));
    }
    nextPlayer.relaxation = Math.min(100, nextPlayer.relaxation + relGain);
    nextPlayer.happiness = Math.max(0, nextPlayer.happiness - hapCost);
    actionLogs.push({
      key: 'action.park.workout',
      modifications: [
        { stat: 'relaxation', diff: relGain },
        { stat: 'happiness', diff: -hapCost }
      ]
    });
  }

  if (!enableEncounters) {
    return { nextPlayer, actionLog: actionLogs[0] };
  }

  const isPartial = Boolean(context.rules.proportionalDivisibleActions && actualHours < costHours);
  nextPlayer = resolveParkEncounterBranch({
    player: nextPlayer,
    deckType: 'workout',
    badDecisionKey: `park_workout_bad_${nextPlayer.id}_${context.turn}_${workouts}`,
    hazardPrefix: `park_hazard_workout_${nextPlayer.id}_${context.turn}_${workouts}`,
    goodPrefix: `park_workout_deck_${nextPlayer.id}_${context.turn}_${workouts}`,
    hazardSubtitle: 'An unexpected incident interrupted your workout:',
    goodTitle: 'Park Workout Encounter',
    goodSubtitle: isPartial
      ? `Quick Workout (${formatHours(actualHours)}h / 3h) - Proportional Effects:`
      : 'Select an athletic training focus:',
    ratio,
    actualHours,
    costHours,
    conditionRes,
    context,
    replayContext: effectiveReplay,
    actionLogs
  });

  return {
    nextPlayer,
    actionLog: actionLogs.length === 1 ? actionLogs[0] : actionLogs
  };
}

// ── BACKWARDS-COMPATIBLE ALIASES ──

export function handleParkStrollAction(
  player: PlayerState,
  action: { type: 'stroll_park' },
  context: ReducerContext,
  replayContext?: ReplayContext
): ActionHandlerResult {
  return handleRelaxParkAction(player, action, context, replayContext);
}

export function handleParkRestAction(
  player: PlayerState,
  action: { type: 'rest_bench' },
  context: ReducerContext,
  replayContext?: ReplayContext
): ActionHandlerResult {
  return handleRelaxParkAction(player, action, context, replayContext);
}

export function handleParkJogAction(
  player: PlayerState,
  action: { type: 'jog_park' },
  context: ReducerContext,
  replayContext?: ReplayContext
): ActionHandlerResult {
  return handleWorkoutParkAction(player, action, context, replayContext);
}
