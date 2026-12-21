import type { PlayerState } from '../gameState';
import type { ReducerContext, ActionHandlerResult } from './types';
import type { ReplayContext } from '../replayTypes';
import { requireConfig, requireAdvancedStatRules } from '../rules';
import { enrollInDegree, buyEducationCredit, study, calcRequiredLessons, formatDegreeProgress, getPrerequisiteChainDepth } from '../educationEngine';
import { spendHours } from '../timeManager';
import { roundToResolution, calcCaffeineBuffer } from '../statMath';
import { resolveDecision } from '../replayTypes';
import { applyHappinessChange } from '../statEffects';

export function handleBuyEducationCreditAction(
  player: PlayerState,
  action: { type: 'buy_education_credit'; baseFee?: number },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  const baseTuition = action.baseFee ?? context.campaign.education?.[0]?.baseTuitionFee ?? 50;
  const result = buyEducationCredit(nextPlayer, baseTuition, context.economicIndex);
  return { nextPlayer: result.updated, actionLog: result.message };
}

export function handleEnrollAction(
  player: PlayerState,
  action: { type: 'enroll'; degreeId: string },
  context: ReducerContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;
  const degDef = context.campaign.education.find(d => d.id === action.degreeId);
  if (degDef) {
    const result = enrollInDegree(nextPlayer, degDef, context.economicIndex, context.rules);
    nextPlayer = result.updated;
    actionLog = result.message;
  }
  return { nextPlayer, actionLog };
}

export function handleStudyAction(
  player: PlayerState,
  action: { type: 'study'; degreeId: string },
  context: ReducerContext,
  replayContext: ReplayContext
): ActionHandlerResult {
  let nextPlayer = structuredClone(player);
  let actionLog;

  const degDef = context.campaign.education.find(d => d.id === action.degreeId);
  if (degDef) {
    const studySessionCost = requireConfig(context.campaign.config.timeRules.studySessionCost, 'timeRules.studySessionCost');
    if (nextPlayer.hoursRemaining <= 0 || (nextPlayer.hoursRemaining < studySessionCost && !context.rules.allowPartialHours)) {
      actionLog = { key: 'action.error.notEnoughTime' };
      return { nextPlayer, actionLog };
    }

    if (context.rules.usePhysicalMentalConditions) {
      if (nextPlayer.enrolledClasses?.[degDef.id] === undefined) {
        actionLog = { key: 'action.error.cannotStudy' };
        return { nextPlayer, actionLog };
      }

      const statRules = requireAdvancedStatRules(context.campaign.config.statRules);
      const actionCount = (nextPlayer.studyActionsThisTurn || 0) + 1;

      const overtimeThreshold = statRules.studyOvertimeThreshold;
      const grindThreshold = statRules.studyGrindThreshold;

      let mentalCost: number;
      let physicalCost: number;

      if (actionCount >= overtimeThreshold) {
        mentalCost = statRules.studyOvertimeMentalCost;
        physicalCost = statRules.studyOvertimePhysicalCost;
      } else if (actionCount >= grindThreshold) {
        mentalCost = statRules.studyGrindMentalCost;
        physicalCost = statRules.studyGrindPhysicalCost;
      } else {
        mentalCost = statRules.studyMentalCost;
        physicalCost = statRules.studyNormalPhysicalCost;
      }

      const prereqDepth = getPrerequisiteChainDepth(degDef.id, context.campaign.education);
      mentalCost += prereqDepth;

      const curPhys = nextPlayer.physicalCondition ?? 50;
      if (curPhys < 10) {
        mentalCost += 1;
      }

      const curMental = nextPlayer.mentalCondition ?? 50;
      const isPercentage = Boolean(context.rules.percentageEducation);
      const required = calcRequiredLessons(nextPlayer, degDef, context.rules);
      const totalRequiredHours = required * studySessionCost;
      const currentProgress = nextPlayer.enrolledClasses?.[degDef.id] || 0;

      let maxSpend = context.rules.allowPartialHours
        ? Math.min(nextPlayer.hoursRemaining, studySessionCost)
        : studySessionCost;

      if (isPercentage && context.rules.proportionalDivisibleActions) {
        const remainingPct = Math.max(0, 100 - currentProgress);
        const hoursNeeded = (remainingPct / 100) * totalRequiredHours;
        if (hoursNeeded < maxSpend) {
          maxSpend = Math.max(0.5, roundToResolution(hoursNeeded, 0.5));
        }
      }

      const hoursToSpend = context.rules.allowPartialHours
        ? Math.min(nextPlayer.hoursRemaining, maxSpend)
        : maxSpend;
      const ratio = hoursToSpend / studySessionCost;

      if (context.rules.proportionalDivisibleActions && hoursToSpend < studySessionCost) {
        const conditionRes = context.rules.conditionResolution;
        physicalCost = Math.max(0, roundToResolution(physicalCost * ratio, conditionRes));
        mentalCost = Math.max(0, roundToResolution(mentalCost * ratio, conditionRes));
      }

      if ((curPhys - physicalCost < 1.0) || (curMental - mentalCost < 1.0)) {
        actionLog = { key: 'action.error.tooExhausted' };
        return { nextPlayer, actionLog };
      }

      // Mistake checks for study
      let physMistake = false;
      let mentalMistake = false;

      const caffeineBuffer = calcCaffeineBuffer(nextPlayer, context.rules);
      const effectivePhys = Math.min(nextPlayer.physicalConditionMax ?? 50, curPhys + caffeineBuffer);
      const effectiveMental = Math.min(nextPlayer.mentalConditionMax ?? 50, curMental + caffeineBuffer);

      const basePhysThreshold = statRules.workMistakePhysicalThreshold;
      const baseMentalThreshold = statRules.workMistakeMentalThreshold;
      const effectiveMentalThreshold = baseMentalThreshold + (2 * prereqDepth);

      if (physicalCost > 0 && effectivePhys < basePhysThreshold) {
        const physChance = (basePhysThreshold - effectivePhys) * 0.025;
        physMistake = resolveDecision(replayContext, `study_phys_mistake_${nextPlayer.id}_${actionCount}`, () => context.rng.next() < physChance);
      }

      if (mentalCost > 0 && effectiveMental < effectiveMentalThreshold) {
        const mentalChance = (effectiveMentalThreshold - effectiveMental) * 0.025;
        mentalMistake = resolveDecision(replayContext, `study_mental_mistake_${nextPlayer.id}_${actionCount}`, () => context.rng.next() < mentalChance);
      }

      nextPlayer = spendHours(nextPlayer, hoursToSpend);
      nextPlayer.studyActionsThisTurn = actionCount;

      nextPlayer.physicalCondition = curPhys - physicalCost;
      nextPlayer.mentalCondition = curMental - mentalCost;

      // Academic freedom bonus check: gives +1 Dep for all study actions, and +2 for overtime
      let baseDepBonus = 0;
      const currentJob = context.campaign.jobs.find(j => j.id === nextPlayer.currentJobId);
      if (currentJob?.tags?.includes('academic_freedom')) {
        if (actionCount >= overtimeThreshold) {
          baseDepBonus = 2;
        } else {
          baseDepBonus = 1;
        }
      }

      const appliedDepBonus = (context.rules.proportionalDivisibleActions && hoursToSpend < studySessionCost)
        ? roundToResolution(baseDepBonus * ratio, 0.5)
        : baseDepBonus;

      if (appliedDepBonus > 0 && !physMistake && !mentalMistake) {
        nextPlayer.dependability = Math.min(100, roundToResolution(nextPlayer.dependability + appliedDepBonus, 0.5));
      }

      const statCosts: string[] = [];
      if (mentalCost > 0) statCosts.push(`-${mentalCost} Mental`);
      if (physicalCost > 0) statCosts.push(`-${physicalCost} Physical`);
      if (appliedDepBonus > 0 && !physMistake && !mentalMistake) statCosts.push(`+${appliedDepBonus} Dep`);
      const statsStr = statCosts.length > 0 ? ` (${statCosts.join(', ')})` : '';

      if (physMistake || mentalMistake) {
        if (physMistake) {
          nextPlayer.physicalConditionMax = Math.max(1, (nextPlayer.physicalConditionMax ?? 50) - 1);
          nextPlayer.physicalCondition = Math.min(nextPlayer.physicalConditionMax, nextPlayer.physicalCondition);
        }
        if (mentalMistake) {
          nextPlayer.resilienceBonus = (nextPlayer.resilienceBonus || 0) - 1;
          nextPlayer.mentalConditionMax = Math.max(1, (nextPlayer.mentalConditionMax ?? 50) - 1);
          nextPlayer.mentalCondition = Math.min(nextPlayer.mentalConditionMax, nextPlayer.mentalCondition);
        }

        // Progress rollback: -10 pp in percentage mode, -1 lesson in discrete mode, floored at 0
        nextPlayer.enrolledClasses = { ...(nextPlayer.enrolledClasses || {}) };
        if (isPercentage) {
          nextPlayer.enrolledClasses[degDef.id] = Math.max(0, currentProgress - 10);
        } else {
          nextPlayer.enrolledClasses[degDef.id] = Math.max(0, (nextPlayer.enrolledClasses[degDef.id] || 0) - 1);
        }

        // Academic strikes: increment strike for this course
        nextPlayer.academicStrikes = { ...(nextPlayer.academicStrikes || {}) };
        const currentStrikes = (nextPlayer.academicStrikes[degDef.id] || 0) + 1;
        nextPlayer.academicStrikes[degDef.id] = currentStrikes;

        const mistakeTypes = [physMistake ? 'Physical' : null, mentalMistake ? 'Mental' : null].filter(Boolean).join(' & ');

        if (currentStrikes >= 3) {
          delete nextPlayer.enrolledClasses[degDef.id];
          delete nextPlayer.enrolledClasses[`${degDef.id}_req`];
          delete nextPlayer.academicStrikes[degDef.id];
          nextPlayer.turnFlags = {
            ...nextPlayer.turnFlags,
            failedClassesThisTurn: Array.from(new Set([...(nextPlayer.turnFlags.failedClassesThisTurn || []), degDef.id]))
          };
          actionLog = {
            key: 'action.education.failedCourse',
            params: { name: degDef.name, type: mistakeTypes, strikes: currentStrikes, stats: statsStr }
          };
        } else {
          actionLog = {
            key: 'action.education.mistake',
            params: { name: degDef.name, type: mistakeTypes, strikes: currentStrikes, stats: statsStr }
          };
        }
      } else {
        // Study progress
        nextPlayer.enrolledClasses = { ...(nextPlayer.enrolledClasses || {}) };
        let isGraduated = false;

        if (isPercentage) {
          const progressGain = (hoursToSpend / totalRequiredHours) * 100;
          const rawProgress = currentProgress + progressGain;
          
          if (rawProgress >= 99.0 || (totalRequiredHours - (currentProgress / 100 * totalRequiredHours) <= hoursToSpend + 0.1)) {
            nextPlayer.enrolledClasses[degDef.id] = 100;
            isGraduated = true;
          } else {
            const newProgress = Math.min(100, roundToResolution(rawProgress, context.rules.educationResolution));
            if (newProgress >= 99.0) {
              nextPlayer.enrolledClasses[degDef.id] = 100;
              isGraduated = true;
            } else {
              nextPlayer.enrolledClasses[degDef.id] = newProgress;
            }
          }
        } else {
          nextPlayer.enrolledClasses[degDef.id] = (nextPlayer.enrolledClasses[degDef.id] || 0) + 1;
          if (nextPlayer.enrolledClasses[degDef.id] >= required) {
            isGraduated = true;
          }
        }

        const currentDisplay = isPercentage 
          ? formatDegreeProgress(nextPlayer.enrolledClasses[degDef.id], true)
          : String(nextPlayer.enrolledClasses[degDef.id]);
        const requiredDisplay = isPercentage ? '100%' : String(required);

        if (isGraduated) {
          if (!nextPlayer.degrees.includes(degDef.id)) {
            nextPlayer.degrees = [...nextPlayer.degrees, degDef.id];
          }
          delete nextPlayer.enrolledClasses[degDef.id];
          delete nextPlayer.enrolledClasses[`${degDef.id}_req`];
          if (nextPlayer.academicStrikes) {
            delete nextPlayer.academicStrikes[degDef.id];
          }

          const prereqDepth = getPrerequisiteChainDepth(degDef.id, context.campaign.education);
          let depReward: number;
          let maxDepReward: number;
          let maxExpReward: number;

          if (context.rules.depthScaledDegreeBonus) {
            const scaledBonus = prereqDepth + 1;
            depReward = scaledBonus;
            maxDepReward = scaledBonus;
            maxExpReward = scaledBonus;
          } else if (context.rules.reducedDegreeStatBonus) {
            depReward = Math.min(2, degDef.rewards.dependability);
            maxDepReward = Math.min(2, degDef.rewards.maxDepBoost);
            maxExpReward = Math.min(2, degDef.rewards.maxExpBoost);
          } else {
            depReward = degDef.rewards.dependability;
            maxDepReward = degDef.rewards.maxDepBoost;
            maxExpReward = degDef.rewards.maxExpBoost;
          }

          // Mental reward in Advanced: (prereqDepth * 2 + 1)
          const mentalOrHappinessReward = context.rules.usePhysicalMentalConditions 
            ? (prereqDepth * 2 + 1)
            : degDef.rewards.happiness;

          nextPlayer = applyHappinessChange(nextPlayer, mentalOrHappinessReward, 'graduation', context.rules, context.campaign.config.statRules);
          nextPlayer.degreeDepBoost += maxDepReward;
          nextPlayer.dependability = Math.min(100, nextPlayer.dependability + depReward);
          nextPlayer.degreeExpBoost += maxExpReward;

          actionLog = { key: 'action.education.graduated', params: { name: degDef.name, stats: statsStr } };
        } else {
          actionLog = { key: 'action.education.studied', params: { name: degDef.name, current: currentDisplay, required: requiredDisplay, stats: statsStr } };
        }
      }
    } else {
      const result = study(nextPlayer, degDef, studySessionCost, context.rules);
      nextPlayer = result.updated;
      actionLog = result.message;
    }
  }

  return { nextPlayer, actionLog };
}
