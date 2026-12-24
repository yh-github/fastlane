import { type GameRules, type StatRules, requireAdvancedStatRules, requireConfig } from '../rules';
import type { EducationDef, JobDef, CampaignBundle } from '../dataLoader';
import type { PlayerState } from '../gameState';
import { getJobInitiativeTier } from '../jobTags';
import { clampZero } from './conditionMath';

/**
 * Calculates the player's dynamic maximum skill cap.
 * If dynamicSkillCaps is disabled in rules, returns maxSkillCap.
 * Otherwise: Base cap + sum of completed degree boosts up to maxSkillCap.
 */
export function calcMaxSkillCap(
  player: { degrees?: string[] },
  skillType: 'skillTech' | 'skillMgmt',
  campaignEducation: EducationDef[] | undefined,
  statRules: StatRules,
  rules: GameRules
): number {
  const sr = requireAdvancedStatRules(statRules);
  if (!rules.dynamicSkillCaps) {
    return sr.maxSkillCap;
  }
  const baseCap = sr.baseSkillCap;
  const maxCap = sr.maxSkillCap;
  if (!player.degrees || player.degrees.length === 0 || !campaignEducation) {
    return baseCap;
  }

  let bonus = 0;
  for (const degId of player.degrees) {
    const def = campaignEducation.find(e => e.id === degId);
    if (!def) continue;
    if (skillType === 'skillTech') {
      if (def.rewards.maxTechBoost !== undefined) {
        bonus += def.rewards.maxTechBoost;
      } else if (def.tags?.includes('technical')) {
        bonus += 2.5;
      }
    } else if (skillType === 'skillMgmt') {
      if (def.rewards.maxMgmtBoost !== undefined) {
        bonus += def.rewards.maxMgmtBoost;
      } else if (def.tags?.includes('management')) {
        bonus += 2.5;
      }
    }
  }

  return Math.min(maxCap, baseCap + bonus);
}

/**
 * Calculate the Employability / Hiring Roll Threshold Score (30-100).
 *
 * The Employability / Rejection Formula.
 * If the roll is > Employability Score, the application fails.
 *
 * @param dependability — Player dependability
 * @param experience    — Player experience
 * @param degreesCount  — Number of degrees completed
 */
export function calcEmployabilityScore(
  dependability: number,
  experience: number,
  degreesCount: number,
  mistakesAtLocation: number = 0,
  social: number = 0,
  isProbation: boolean = false
): number {
  const socialBonus = Math.floor((social || 0) / 15);
  const baseScore = Math.floor(30 + (10 + dependability + experience + 8 * degreesCount) / 3) + socialBonus;
  const score = Math.max(0, baseScore - mistakesAtLocation);
  return isProbation ? Math.floor(score / 2) : score;
}

/**
 * Calculate the Advanced Per-Job Employability Score.
 * Accounts for qualification margin, location innovations, degrees, social charm,
 * and labor market dynamics across economic cycles.
 */
export interface EmployabilityCalculatorOptions {
  dependability: number;
  experience: number;
  degreesCount: number;
  jobReqDep: number;
  jobReqExp: number;
  innovationsAtLocation?: number;
  initiativesAtLocation?: number;
  mistakesAtLocation?: number;
  social?: number;
  economicIndex?: number;
  isProbation?: boolean;
  isFrontline?: boolean;
  skillTech?: number;
  isTechnical?: boolean;
  skillMgmt?: number;
  isManagement?: boolean;
  physicalCondition?: number;
  isLookFit?: boolean;
  attireModifier?: number;

  // Extensions for wage-scaled and tag-aware employability
  jobBaseWage?: number;
  minCampaignWage?: number;
  maxCampaignWage?: number;
  jobTags?: string[];
  rules?: GameRules;
  statRules?: StatRules;
}

/**
 * Calculates a dynamic employability score based on physical/mental condition models.
 * Accounts for qualification margin, location innovations, degrees, social charm,
 * and labor market dynamics across economic cycles.
 */
export function calcAdvancedJobEmployabilityScore(opts: EmployabilityCalculatorOptions): number {
  const {
    dependability, experience, degreesCount, jobReqDep, jobReqExp,
    innovationsAtLocation = 0, initiativesAtLocation = 0, mistakesAtLocation = 0, social = 0, economicIndex = 0,
    isProbation = false, isFrontline = false, skillTech = 0, isTechnical = false,
    skillMgmt = 0, isManagement = false, physicalCondition = 50, isLookFit = false,
    attireModifier = 0
  } = opts;

  // New Wage-Scaled & Tag-Aware Employability system
  if (opts.rules?.wageScaledEmployability) {
    const sr = requireAdvancedStatRules(requireConfig(opts.statRules, 'statRules'));
    const base = sr.baseEmployability;

    // Decoupled raw margin: Experience is Experience, Dependability is Dependability
    const depMargin = Math.max(0, dependability - jobReqDep);
    const expMargin = Math.max(0, experience - jobReqExp);
    const marginRate = sr.employabilityMarginRate;
    const maxMarginBonus = sr.employabilityMaxMarginBonus;
    const marginBonus = Math.min(
      maxMarginBonus,
      Math.floor((depMargin + expMargin) * marginRate)
    );

    // Normalized Wage Competition
    const minW = opts.minCampaignWage ?? 4;
    const maxW = opts.maxCampaignWage ?? 25;
    const jobW = opts.jobBaseWage ?? minW;
    const wageRatio = maxW > minW ? Math.max(0, Math.min(1, (jobW - minW) / (maxW - minW))) : 0;
    const maxWagePenalty = sr.maxWageCompetitionPenalty;
    const baseWageComp = Math.round(wageRatio * maxWagePenalty);

    // Tag competition modifiers
    let tagModifier = 0;
    if (opts.jobTags) {
      for (const tag of opts.jobTags) {
        if (sr.tagCompetitionModifiers[tag] !== undefined) {
          tagModifier += sr.tagCompetitionModifiers[tag];
        }
      }
    }
    const wageCompetition = Math.max(0, baseWageComp + tagModifier);

    // Domain Skill Leverage
    const skillRate = sr.employabilitySkillBonusRate;
    const techBonus = isTechnical ? Math.floor((skillTech || 0) * skillRate) : 0;
    const mgmtBonus = isManagement ? Math.floor((skillMgmt || 0) * skillRate) : 0;

    // Social weighting: Frontline vs Non-Frontline
    let socialBonus = 0;
    if (isFrontline) {
      const socialDelta = (social || 0) - sr.socialEmployabilityBaseline;
      socialBonus = Math.round(socialDelta * sr.frontlineSocialEmployabilityRate);
    } else {
      socialBonus = Math.floor((social || 0) * sr.generalSocialEmployabilityRate);
    }

    const degreesBonus = degreesCount * 1;
    const innovBonus = innovationsAtLocation * 5;
    const initiativeBonus = initiativesAtLocation * 5;
    const mistakesPenalty = mistakesAtLocation * 5;
    const lookFitBonus = isLookFit ? Math.max(0, physicalCondition - 30) * 2 : 0;

    let econModifier = 0;
    if (economicIndex >= 0) {
      econModifier = Math.floor(economicIndex / 10);
    } else {
      if (jobReqDep <= 20) {
        econModifier = Math.floor(economicIndex / 10);
      } else if (jobReqDep <= 40) {
        econModifier = Math.floor(economicIndex / 5);
      } else {
        econModifier = Math.floor(economicIndex / 2.5);
      }
    }

    const rawScore = base + marginBonus - wageCompetition + techBonus + mgmtBonus 
                   + socialBonus + degreesBonus + innovBonus + initiativeBonus 
                   + lookFitBonus + econModifier + attireModifier - mistakesPenalty;

    const clampedScore = Math.max(1, Math.min(99, rawScore));
    return isProbation ? Math.floor(clampedScore / 2) : clampedScore;
  }

  // Classic/Default Advanced formula
  const base = 45;
  const effectiveDep = dependability + (isTechnical ? skillTech : 0) + (isManagement ? skillMgmt : 0);
  const effectiveExp = experience + (isTechnical ? skillTech : 0) + (isManagement ? skillMgmt : 0);
  const depMargin = Math.max(0, effectiveDep - jobReqDep);
  const expMargin = Math.max(0, effectiveExp - jobReqExp);
  const marginBonus = Math.min(45, Math.floor(0.5 * (depMargin + expMargin)));

  const degreesBonus = degreesCount * 1;
  const innovBonus = innovationsAtLocation * 5;
  const initiativeBonus = initiativesAtLocation * 5;
  const mistakesPenalty = mistakesAtLocation * 5;
  const socialBonus = isFrontline
    ? 2 * Math.floor((social || 0) / 10)
    : Math.floor((social || 0) / 10);
  const techBonus = isTechnical ? Math.floor(skillTech * 1.5) : 0;
  const mgmtBonus = isManagement ? Math.floor(skillMgmt * 1.5) : 0;
  const lookFitBonus = isLookFit
    ? Math.max(0, physicalCondition - 30) * 2
    : 0;

  let econModifier = 0;
  if (economicIndex >= 0) {
    econModifier = Math.floor(economicIndex / 10);
  } else {
    // In recession (< 0), tier-scaled penalty based on job required dependability
    if (jobReqDep <= 20) {
      econModifier = Math.floor(economicIndex / 10); // e.g. -3 at -30 index
    } else if (jobReqDep <= 40) {
      econModifier = Math.floor(economicIndex / 5);  // e.g. -6 at -30 index
    } else {
      econModifier = Math.floor(economicIndex / 2.5); // e.g. -12 at -30 index
    }
  }

  const rawScore = base + marginBonus + degreesBonus + innovBonus + initiativeBonus + socialBonus + techBonus + mgmtBonus + lookFitBonus + econModifier + attireModifier - mistakesPenalty;
  const clampedScore = Math.max(1, Math.min(99, rawScore));
  return isProbation ? Math.floor(clampedScore / 2) : clampedScore;
}

/**
 * Calculate dependability decay for the start of a turn.
 * Always flat -dependabilityWeeklyDecay per turn in Base pipeline.
 * In Advanced pipeline: dep_loss = Math.max(1, Math.ceil(D_REQ / 10) - Math.floor(social / 25)),
 * where D_REQ is current job requirement or 3 for unemployed.
 */
export function calcDependabilityDecay(
  current: number,
  statRules: StatRules,
  jobRequiredDep?: number,
  isAdvanced?: boolean,
  social: number = 0,
  isHighDowntime: boolean = false,
  isExecutiveManagement: boolean = false
): number {
  if (isAdvanced) {
    const baseDepLoss = (jobRequiredDep !== undefined && jobRequiredDep > 0)
      ? Math.ceil(jobRequiredDep / 10)
      : 3;
    const socialOffset = Math.floor((social || 0) / 25);
    let depLoss = Math.max(1, baseDepLoss - socialOffset);
    if (isHighDowntime) {
      depLoss = Math.max(0.5, depLoss / 2);
    }
    if (isExecutiveManagement) {
      depLoss += 1;
    }
    return clampZero(current - depLoss);
  }
  return clampZero(current - statRules.dependabilityWeeklyDecay);
}

/**
 * Calculate the maximum possible dependability.
 * Capped by the job's requirement plus degree bonuses and innovation breakthroughs.
 *
 * @param jobRequiredDep — The dependability required by the current job (0 if unemployed)
 * @param degreeDepBoost — Cumulative dependability boost from all completed degrees
 * @param depMaxBonus    — Bonus cap expansion from innovation breakthroughs
 */
export function calcMaxDependability(jobRequiredDep: number, degreeDepBoost: number, depMaxBonus: number = 0): number {
  return 20 + jobRequiredDep + degreeDepBoost + depMaxBonus;
}

/**
 * Calculate the maximum possible experience.
 * Capped by the job's requirement plus degree bonuses and innovation breakthroughs.
 *
 * @param jobRequiredExp — The experience required by the current job (0 if unemployed)
 * @param degreeExpBoost — Cumulative experience boost from all completed degrees
 * @param xpMaxBonus     — Bonus cap expansion from innovation breakthroughs
 */
export function calcMaxExperience(jobRequiredExp: number, degreeExpBoost: number, xpMaxBonus: number = 0): number {
  return 10 + jobRequiredExp + degreeExpBoost + xpMaxBonus;
}

/**
 * Calculate prorated wage if working a partial shift (less than 6 hours).
 *
 * @param baseWage       — The locked-in hourly wage
 * @param hoursRemaining — Hours remaining in the turn (1 to 5)
 */
export function calcProratedWage(baseWage: number, hoursRemaining: number): number {
  return Math.floor((baseWage * 8 * hoursRemaining) / 6);
}

/**
 * Calculate the dependability required to get a raise at the current job.
 * Innovation breakthroughs discount previous raises.
 *
 * @param jobRequiredDep — Base dependability required for the job
 * @param raisesReceived — Number of raises already received at this job
 * @param innovationCount — Number of innovation breakthroughs at this job
 */
export function calcRaiseThreshold(jobRequiredDep: number, raisesReceived: number, innovationCount: number = 0): number {
  return jobRequiredDep + 5 * Math.max(0, raisesReceived - innovationCount);
}

export type CareerTier = 1 | 2 | 3 | 4 | 5;

export const DEFAULT_CAREER_TIER_CAPS: readonly [number, number, number, number, number] = [25, 45, 65, 85, 100];

/**
 * Determines the Career Tier (1-5) for a job.
 * Uses explicit `job.careerTier` if provided, otherwise derives it from normalized `baseWage`
 * across the campaign's job wage range (defaulting to 4..25).
 *   Tier 1 ($4-$7):   Cap 25 (Entry-level)
 *   Tier 2 ($8-$11):  Cap 45 (Skilled / Frontline)
 *   Tier 3 ($12-$15): Cap 65 (Supervisor / Specialist)
 *   Tier 4 ($16-$19): Cap 85 (Senior Mgmt / Professional)
 *   Tier 5 ($20-$25): Cap 100 (Executive / Elite)
 */
export function getJobCareerTier(job: JobDef, allJobs?: JobDef[]): CareerTier {
  if (job.careerTier !== undefined && job.careerTier >= 1 && job.careerTier <= 5) {
    return job.careerTier;
  }
  let minW = 4;
  let maxW = 25;
  if (allJobs && allJobs.length > 0) {
    const wages = allJobs.map(j => j.baseWage).filter(w => w > 0);
    if (wages.length > 0) {
      minW = Math.min(...wages);
      maxW = Math.max(...wages);
    }
  }
  const ratio = maxW > minW ? Math.max(0, Math.min(1, (job.baseWage - minW) / (maxW - minW))) : 0;
  if (ratio >= 0.75) return 5;
  if (ratio >= 0.55) return 4;
  if (ratio >= 0.35) return 3;
  if (ratio >= 0.18) return 2;
  return 1;
}

/**
 * Returns the maximum Career Goal score achievable while holding the given job.
 */
export function getJobCareerCap(job: JobDef, allJobs?: JobDef[], statRules?: Partial<StatRules>): number {
  const tier = getJobCareerTier(job, allJobs);
  const caps = statRules?.careerTierCaps ?? DEFAULT_CAREER_TIER_CAPS;
  return caps[tier - 1] ?? DEFAULT_CAREER_TIER_CAPS[tier - 1];
}

export interface CareerProgressOptions {
  job?: JobDef | null;
  allJobs?: JobDef[];
  raisesAtCurrentJob?: number;
  rules?: Partial<GameRules>;
  statRules?: Partial<StatRules>;
}

/**
 * Calculate current Career stat (0-100).
 * - Classic / QoL: 1.25 * Dependability (80 Dependability = 100 Career), 0 if unemployed.
 * - Advanced (`tieredCareerGoal`): Anchored by the current job's Career Tier cap (25/45/65/85/100)
 *   with `careerBaseShare` (75%) awarded for holding the job and the remaining 25% scaled by
 *   effective dependability (Dependability + raises * careerRaiseBonus) up to `careerPerformanceDepTarget` (80).
 */
export function calcCareerProgress(
  dependability: number,
  hasJob: boolean,
  options?: CareerProgressOptions
): number {
  if (!hasJob) return 0;
  if (options?.rules?.tieredCareerGoal && options.job) {
    const cap = getJobCareerCap(options.job, options.allJobs, options.statRules);
    const baseShare = options.statRules?.careerBaseShare ?? 0.75;
    const depTarget = options.statRules?.careerPerformanceDepTarget ?? 80;
    const raiseBonus = options.statRules?.careerRaiseBonus ?? 5;
    const effectiveDep = Math.max(0, dependability) + (options.raisesAtCurrentJob ?? 0) * raiseBonus;
    const perfRatio = depTarget > 0 ? Math.min(1, effectiveDep / depTarget) : 1;
    const score = cap * (baseShare + (1 - baseShare) * perfRatio);
    return Math.min(cap, Math.floor(score));
  }
  // Script 108 moves in steps of ten: `(dependability / 8) * 10` in whole numbers.
  if (options?.rules?.exactSierraRules) return Math.min(100, Math.floor(dependability / 8) * 10);
  return Math.min(100, Math.floor(1.25 * dependability));
}

export interface EffectiveJobRequirements {
  reqDep: number;
  reqExp: number;
  baseReqDep: number;
  baseReqExp: number;
  meritDiscount: number;
  demeritPenaltyDep: number;
  demeritPenaltyExp: number;
  isAdjacent: boolean;
}

/**
 * Calculates effective job requirements (Dependability and Experience) taking into account:
 * - Workplace Merits (initiatives): -2 Dep and -2 Exp per merit, ONLY IF targetTier <= currentTier + 1
 * - Workplace Demerits (mistakes): +3 Dep and +2 Exp per mistake (always applied at current location)
 *
 * In classic mode or when isAdvanced is false, returns unmodified base requirements.
 */
export function calcEffectiveJobRequirements(
  job: JobDef | undefined | null,
  player: PlayerState,
  isAdvanced: boolean,
  campaign?: CampaignBundle
): EffectiveJobRequirements {
  const baseReqDep = job ? job.requirements.dependability : 0;
  const baseReqExp = job ? job.requirements.experience : 0;

  if (!isAdvanced || !job) {
    return {
      reqDep: baseReqDep,
      reqExp: baseReqExp,
      baseReqDep,
      baseReqExp,
      meritDiscount: 0,
      demeritPenaltyDep: 0,
      demeritPenaltyExp: 0,
      isAdjacent: true
    };
  }

  const targetTier = getJobInitiativeTier(job);
  let currentTier: 1 | 2 | 3 = 1;
  if (player.currentJobId) {
    const curJob = campaign?.jobs.find(j => j.id === player.currentJobId);
    currentTier = curJob ? getJobInitiativeTier(curJob) : (player.currentJobTier as 1 | 2 | 3 ?? 1);
  } else if (player.currentJobTier) {
    currentTier = player.currentJobTier as 1 | 2 | 3;
  }

  const isAdjacent = targetTier <= currentTier + 1;
  const locMerits = player.initiativesByLocation?.[job.locationId] || 0;
  const locMistakes = player.mistakesByLocation?.[job.locationId] || 0;

  const meritDiscount = isAdjacent ? locMerits * 2 : 0;
  const demeritPenaltyDep = locMistakes * 3;
  const demeritPenaltyExp = locMistakes * 2;

  const reqDep = Math.max(0, baseReqDep - meritDiscount + demeritPenaltyDep);
  const reqExp = Math.max(0, baseReqExp - meritDiscount + demeritPenaltyExp);

  return {
    reqDep,
    reqExp,
    baseReqDep,
    baseReqExp,
    meritDiscount,
    demeritPenaltyDep,
    demeritPenaltyExp,
    isAdjacent
  };
}
