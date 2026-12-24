/** The strategy guide to each way of working, tailored to the job. Content only, no React. */
import type { TFunction } from 'i18next';
import type { JobDef } from '../../../engine/dataLoader';
import type { PlayerState } from '../../../engine/gameState';
import type { WorkMode } from '../../../engine/jobEngine';
import type { StatRules } from '../../../engine/rules';
import {
  hasJobTag,
  getJobPhysicalMistakeThreshold,
  getJobPhysicalMistakeRate,
  getJobMentalMistakeThreshold,
  getJobMentalMistakeRate,
  getJobSocialMistakeThreshold,
  getJobSocialMistakeRate,
  getExecutiveMistakeExpMargin,
  getExecutiveMistakeRate
} from '../../../engine/jobTags';
import { scopedTranslate } from '../../scopedTranslate';

export interface GuideEntry { icon: string; title: string; desc: string }

export interface WorkModeGuide {
  title: string;
  icon: string;
  badge: string;
  themeColor: string;
  glowColor: string;
  fluff: string;
  rationale: string;
  /** What affects this way of working. */
  inputs: GuideEntry[];
  /** What it brings. */
  outputs: GuideEntry[];
  tips: string[];
}

interface GuideContext { player: PlayerState; job: JobDef; statRules?: StatRules; t: TFunction }

export function getWorkModeGuide(mode: WorkMode, context: GuideContext): WorkModeGuide {
  switch (mode) {
    case 'work_work': return guideToWorking(context);
    case 'look_busy': return guideToLookingBusy(context);
    case 'face_time': return guideToFaceTime(context);
    case 'show_initiative':
    case 'innovate': return guideToInitiative(context);
  }
}

function describeJob({ player, job, statRules }: GuideContext) {
  const isMiddleManagement = hasJobTag(job, 'middle_management');
  const isExecutive = hasJobTag(job, 'executive_management');
  return {
    isHeavyPhysical: hasJobTag(job, 'heavy_physical'),
    isFrontline: hasJobTag(job, 'frontline_service'),
    isTechnical: hasJobTag(job, 'technical'),
    isMiddleManagement,
    isExecutive,
    isManagement: isMiddleManagement || isExecutive,
    requiredExperience: job.requirements?.experience ?? 0,
    wage: player.currentWage || job.baseWage,
    physical: { threshold: getJobPhysicalMistakeThreshold(job, statRules), rate: getJobPhysicalMistakeRate(statRules) },
    mental: { threshold: getJobMentalMistakeThreshold(job, statRules), rate: getJobMentalMistakeRate(statRules) },
    social: { threshold: getJobSocialMistakeThreshold(job, statRules), rate: getJobSocialMistakeRate(statRules) },
    executive: { margin: getExecutiveMistakeExpMargin(statRules), rate: getExecutiveMistakeRate(statRules) },
  };
}

const percent = (rate: number, digits = 1) => `${(rate * 100).toFixed(digits)}%`;

/** Keeps the entries whose condition holds: `condition && entry`. */
const compact = <T,>(entries: Array<T | false>): T[] => entries.filter((entry): entry is T => entry !== false);

function guideToWorking(context: GuideContext): WorkModeGuide {
  const say = scopedTranslate(context.t, 'workGuide.work');
  const job = describeJob(context);
  const { physical, mental, executive } = job;
  const physicalRisk = { threshold: physical.threshold, rate: percent(physical.rate) };
  const mentalRisk = { threshold: mental.threshold, rate: percent(mental.rate) };
  return {
    title: context.t('action.workModal.workWork', { defaultValue: 'Work Work (Standard Shift)' }),
    icon: '💼',
    badge: say('badge', 'CORE SHIFT'),
    themeColor: '#10b981',
    glowColor: 'rgba(16, 185, 129, 0.4)',
    fluff: say('fluff', 'Put your head down and grind through the queue. Reliable output earns steady respect and raises. The backbone of every business is the honest shift performed without shortcuts.'),
    rationale: say('rationale', 'Represents focused, routine labor where personal reliability directly translates into career advancement and dependable income.'),
    inputs: compact([
      {
        icon: '⏳',
        title: say('durationTitle', 'Shift Duration'),
        desc: say('durationText', 'Consumes 6 hours per standard session (or remaining hours). Partial shifts prorate pay and fatigue proportionally.')
      },
      {
        icon: '💪',
        title: say('physicalTitle', 'Physical Threshold'),
        desc: job.isHeavyPhysical
          ? say('physicalHeavy', `Heavy Physical job: Physical mistake risk triggers below ${physicalRisk.threshold} Physical condition (${physicalRisk.rate} per point below ${physicalRisk.threshold}).`, physicalRisk)
          : say('physicalNormal', `Normal job: Physical mistake risk triggers below ${physicalRisk.threshold} Physical condition (${physicalRisk.rate} per point below ${physicalRisk.threshold}).`, physicalRisk)
      },
      {
        icon: '🧠',
        title: say('mentalTitle', 'Mental Threshold'),
        desc: job.isExecutive
          ? say('mentalExecutive', `Executive Management: Mental mistake risk triggers below elevated threshold of ${mentalRisk.threshold} Mental condition (${mentalRisk.rate} per point below ${mentalRisk.threshold}).`, mentalRisk)
          : say('mentalNormal', `Mental mistake risk triggers below ${mentalRisk.threshold} Mental condition (${mentalRisk.rate} per point below ${mentalRisk.threshold}). If both conditions are low, mistake probabilities compound.`, mentalRisk)
      },
      job.isFrontline && {
        icon: '🏷️',
        title: say('frontlineTitle', 'Frontline Service Tag'),
        desc: say('frontlineText', 'Working customer-facing shifts 1–3 builds +1 Social. Shifts 4–7 are neutral. Overtime (Shift 8+) drains -1 Social due to burnout.')
      },
      job.isTechnical && {
        icon: '🔧',
        title: say('technicalTitle', 'Technical Tag'),
        desc: say('technicalText', 'Builds Technical Skill (+0.10 per Exp earned) to fulfill technical prerequisites for promotions.')
      },
      job.isManagement && {
        icon: '👔',
        title: say('leadershipTitle', 'Leadership Tag'),
        desc: job.isExecutive
          ? say('leadershipExecutive', `Awards +0.50 Leadership per Exp earned. Executive oversight brings high mental accountability: +1 weekly Dep decay, and mental mistakes trigger below ${mental.threshold} Mental.`, { threshold: mental.threshold })
          : say('leadershipMiddle', 'Awards +0.25 Leadership per Exp earned.')
      },
      job.isExecutive && {
        icon: '💼',
        title: say('executiveTitle', 'Executive Experience Buffer'),
        desc: say('executiveText', `Requires a buffer of +${executive.margin} Experience above the role requirement (${job.requiredExperience} Exp). Falling below this safety buffer incurs a base executive blunder risk of ${percent(executive.rate)} per missing Experience point.`, {
          margin: executive.margin, required: job.requiredExperience, rate: percent(executive.rate)
        })
      }
    ]),
    outputs: [
      {
        icon: '💵',
        title: say('wagesTitle', 'Full Wages'),
        desc: say('wagesText', `Earns 100% of your hourly wage ($${job.wage}/hr) for all hours worked.`, { wage: job.wage })
      },
      {
        icon: '🤝',
        title: say('dependabilityTitle', 'Dependability (+1.0)'),
        desc: say('dependabilityText', 'Builds vital Dependability needed to qualify for promotions, raises, and job security.')
      },
      {
        icon: '👌',
        title: say('experienceTitle', 'Experience'),
        desc: job.isHeavyPhysical
          ? say('experienceHeavy', 'Builds +0.5 Experience (halved on manual labor roles).')
          : say('experienceNormal', 'Builds +1.0 Experience toward career advancement.')
      },
      {
        icon: '⚠️',
        title: say('mistakesTitle', 'Mistake Demerits'),
        desc: say('mistakesText', 'Mistakes reduce your max condition by -1, add a location demerit, and risk immediate termination on 3 mistakes in one turn.')
      }
    ],
    tips: [
      say('tipEarly', 'Best used early in the turn when your energy is high (> 20 Physical & Mental) to bank steady wages safely.'),
      say('tipDependability', 'Prioritize this mode when you need Dependability to meet the requirements for an upcoming raise or promotion.'),
      say('tipOvertime', 'Watch out when entering Grind (Shift 4+) or Overtime (Shift 8+) as fatigue penalties increase significantly.')
    ]
  };
}

function guideToLookingBusy(context: GuideContext): WorkModeGuide {
  const say = scopedTranslate(context.t, 'workGuide.busy');
  const job = describeJob(context);
  return {
    title: context.t('action.workModal.lookBusy', { defaultValue: 'Look Busy (Coasting & Rest)' }),
    icon: '👀',
    badge: say('badge', 'ENERGY CONSERVATION'),
    themeColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.4)',
    fluff: say('fluff', 'Shuffle papers, keep spreadsheets open, and master the art of looking swamped while resting your legs. In large workplaces, looking productive is half the battle.'),
    rationale: say('rationale', 'Real-world pacing. Sometimes survival requires doing the bare minimum to stay afloat and conserve energy for what matters.'),
    inputs: compact([
      {
        icon: '💪',
        title: say('fatigueTitle', 'Reduced Fatigue'),
        desc: say('fatigueText', 'Drains only 50% of the normal physical cost, letting you rest your body while staying on the clock.')
      },
      {
        icon: '🧠',
        title: say('mentalTitle', 'Half Mental Drain'),
        desc: say('mentalText', 'Reduces mental fatigue drain by half, significantly lowering the risk of cognitive mistakes.')
      },
      job.isMiddleManagement && {
        icon: '🚫',
        title: say('managementTitle', 'Middle Management Restriction'),
        desc: say('managementText', 'Disabled! Supervisors are closely scrutinized and cannot afford to coast visibly.')
      },
      job.isHeavyPhysical && {
        icon: '⚠️',
        title: say('heavyTitle', 'Heavy Physical Penalty'),
        desc: say('heavyText', 'Harder to fake manual labor on the floor; incurs an immediate -1.0 Dependability penalty.')
      }
    ]),
    outputs: compact([
      job.isFrontline && {
        icon: '👥',
        title: say('frontlineTitle', 'Frontline Service Penalty (-1 Social)'),
        desc: say('frontlineText', 'Coasting and ignoring customers in customer-facing roles damages your reputation (-1 Social standing).')
      },
      {
        icon: '💵',
        title: say('wagesTitle', 'Full Wages'),
        desc: say('wagesText', `You still collect your full hourly wage ($${job.wage}/hr) for coasting through the shift.`, { wage: job.wage })
      },
      {
        icon: '🤝',
        title: say('dependabilityTitle', 'No Dependability Growth'),
        desc: say('dependabilityText', 'Awards +0 Dependability (or -1.0 on heavy physical jobs). Your supervisor notices you are coasting.')
      },
      {
        icon: '👌',
        title: say('experienceTitle', 'No Experience Gain'),
        desc: say('experienceText', 'Awards +0 Experience. You cannot sharpen your skills while doing the bare minimum.')
      }
    ]),
    tips: compact([
      job.isFrontline && say('tipFrontline', 'Warning: Looking busy on Frontline Service jobs costs -1 Social standing because customers notice your absence!'),
      say('tipPhysical', `Ideal when your Physical condition drops below ${job.physical.threshold} and you need cash without risking devastating mistakes.`, { threshold: job.physical.threshold }),
      say('tipStamina', 'Great when your Dependability is already safely above your job requirements and you need to conserve stamina for studying or chores.'),
      say('tipPromotion', 'Avoid this mode if you are actively working towards an upcoming promotion that requires Dependability gains.')
    ])
  };
}

function guideToFaceTime(context: GuideContext): WorkModeGuide {
  const say = scopedTranslate(context.t, 'workGuide.faceTime');
  const job = describeJob(context);
  return {
    title: context.t('action.workModal.faceTime', { defaultValue: 'Face Time (Politics & Networking)' }),
    icon: '🤝',
    badge: say('badge', 'CORPORATE POLITICS'),
    themeColor: '#0ea5e9',
    glowColor: 'rgba(14, 165, 233, 0.4)',
    fluff: say('fluff', "Linger by the water cooler, chat up supervisors, and build alliances that open corporate doors. Success isn't just about what you know—it's about who you know."),
    rationale: say('rationale', 'Corporate ladder climbing where relationship-building and office politics substitute for raw technical output.'),
    inputs: compact([
      {
        icon: '👥',
        title: say('socialTitle', 'Social Standing'),
        desc: say('socialText', 'Higher current Social standing increases your probability of successfully impressing colleagues and winning alliances.')
      },
      job.isHeavyPhysical && {
        icon: '🚫',
        title: say('heavyTitle', 'Manual Labor Restriction'),
        desc: say('heavyText', 'Disabled! There are no water coolers or political lounges on the assembly line or construction floor.')
      },
      job.isManagement && {
        icon: '👔',
        title: say('managementTitle', 'Executive Affinity'),
        desc: say('managementText', 'Guarantees +0.15 Leadership growth on every successful Face Time session.')
      }
    ]),
    outputs: [
      {
        icon: '💵',
        title: say('unpaidTitle', 'Unpaid Shift ($0 Pay)'),
        desc: say('unpaidText', 'Earns $0 wages. You are investing shift hours into political capital rather than billable output.')
      },
      {
        icon: '🧹',
        title: say('demeritTitle', 'Clear 1 Workplace Demerit'),
        desc: say('demeritText', 'Clears 1 recorded mistake incident from your employment file at this workplace.')
      },
      {
        icon: '🤝',
        title: say('dependabilityTitle', 'High Dependability Boost'),
        desc: say('dependabilityText', 'Builds +1.0 to +2.5 Dependability through visible presence and active loyalty displays.')
      },
      {
        icon: '👥',
        title: say('rollTitle', 'Social Skill Roll'),
        desc: say('rollText', 'Rolls for +1 permanent Social stat growth to elevate your standing in the city.')
      }
    ],
    tips: [
      say('tipPromotion', 'Use when your bank balance is healthy and you want to fast-track promotions into high-paying management tiers.'),
      say('tipSocial', 'Great way to raise Social standing to unlock luxury housing or bypass strict interview requirements.'),
      say('tipSavings', 'Remember that it pays $0! Always ensure you have enough savings to cover upcoming rent and food.')
    ]
  };
}

function guideToInitiative(context: GuideContext): WorkModeGuide {
  const say = scopedTranslate(context.t, 'workGuide.initiative');
  const job = describeJob(context);
  const { social, executive } = job;
  const current = context.player.experience;
  const needed = job.requiredExperience + 10;
  const socialRisk = { threshold: social.threshold, rate: percent(social.rate, 2) };
  const basePay = Math.floor(job.wage * 0.4);
  return {
    title: context.t('action.workModal.showInitiative', { defaultValue: 'Show Initiative (Dynamic Initiative Deck & Problem Solving)' }),
    icon: '🌟',
    badge: say('badge', 'INITIATIVE DECK'),
    themeColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.4)',
    fluff: say('fluff', "Step up, take charge of unresolved problems, and demonstrate initiative. Draw strategic initiative cards tailored to your job tier and workplace. It's demanding and earns lower base wages, but awards powerful tailored bonuses and career standing."),
    rationale: say('rationale', 'Agency-driven initiative mini-game: draw cards (choose 1) scaled to job requirements. Build leadership, gain technical proficiency, pocket cash bounties, protect ethics to restore Mental health, or tackle high-stakes strategic crunch.'),
    inputs: compact([
      (current ?? 0) >= needed
        ? {
          icon: '👌',
          title: say('masteryMetTitle', `Role Mastery Satisfied (${current}/${needed} Exp)`, { current, needed }),
          desc: say('masteryMetText', `You have ${current} Experience (exceeds ${needed}), qualifying you to step up and lead.`, { current, needed })
        }
        : {
          icon: '❌',
          title: say('masteryNeededTitle', 'Role Mastery Required (+10 Exp above job req)'),
          desc: say('masteryNeededText', `You need at least ${needed} Experience (+10 above job requirement) before you can show initiative.`, { needed })
        },
      {
        icon: '💪',
        title: say('strainTitle', 'High Physical & Mental Strain'),
        desc: say('strainText', 'Costs 1.5x standard Physical fatigue and +2.0 extra Mental strain as you take on extra responsibilities.')
      },
      {
        icon: '👥',
        title: say('socialTitle', 'Social Mistake Vulnerability'),
        desc: job.isFrontline
          ? say('socialFrontline', `Frontline Service: Social mistake threshold is ${socialRisk.threshold} (elevated frontline standard). When below ${socialRisk.threshold} Social, mistake risk increases by ${socialRisk.rate} per missing point.`, socialRisk)
          : say('socialNormal', `Standard Job: Social mistake threshold is ${socialRisk.threshold}. Low Social (below ${socialRisk.threshold}) risks awkward friction and workplace incidents (${socialRisk.rate}/pt).`, socialRisk)
      },
      job.isExecutive && {
        icon: '💼',
        title: say('executiveTitle', 'Executive Experience Buffer'),
        desc: say('executiveText', `Executive oversight requires a buffer of +${executive.margin} Experience above the job requirement (${job.requiredExperience} Exp). Each point below this buffer adds ${percent(executive.rate)} base blunder risk.`, {
          margin: executive.margin, required: job.requiredExperience, rate: percent(executive.rate)
        })
      }
    ]),
    outputs: [
      {
        icon: '🃏',
        title: say('cardsTitle', 'Dynamic Initiative Cards (Choose 1)'),
        desc: say('cardsText', 'Draws 2 cards (Tier 1 & 2 jobs) or 3 cards (Executive Manager jobs). Archetypes include: Leadership (👔), Technical / DIY (🔧), Role Mastery / Exp (📈), Cash Bounties (💵, near merit cap), Ethics & Integrity (🧠, +Mental recovery), and high-stakes Strategic Crunch (⚠️).')
      },
      {
        icon: '🌟',
        title: job.isExecutive
          ? say('standingExecutiveTitle', 'Workplace Standing (+2 Merits, +10% Employability)')
          : say('standingTitle', 'Workplace Standing (+1 Merit, +5% Employability)'),
        desc: say('standingText', 'Builds Workplace Merits at this employer: adds +5% employability per merit on all jobs here, discounts adjacent job requirements by -2 Dep & -2 Exp per merit, and expands firing buffer.')
      },
      describeInitiativeDependability(job, context.t),
      {
        icon: '💵',
        title: say('payTitle', 'Base Pay (40% Wages)'),
        desc: say('payText', `Earns 40% of standard hourly wage ($${basePay}/hr) in addition to any card cash rewards. You are investing time into solving problems rather than routine queue work.`, { wage: basePay })
      }
    ],
    tips: [
      say('tipIncidents', 'Use Show Initiative to erase damaging mistake incidents before your employer disciplines or fires you.'),
      say('tipMental', 'Low on Mental condition? Look for Ethics & Aesthetics cards (🧘) to restore Mental condition (+Mental).'),
      say('tipExecutive', 'Executive positions draw 3 cards with high stakes: Strategic Crunch cards offer massive payouts but cost Mental/Social/Cash and expose you to burnout mistakes.'),
      say('tipTechnical', 'Workplaces with technical jobs offer Technical cards (🔧), letting you build tech skills even in non-technical roles.')
    ]
  };
}

function describeInitiativeDependability(job: { isExecutive: boolean; isMiddleManagement: boolean }, t: TFunction): GuideEntry {
  const say = scopedTranslate(t, 'workGuide.initiative');
  const gain = job.isExecutive ? '2.0' : job.isMiddleManagement ? '1.5' : '1.0';
  return {
    icon: '🤝',
    title: say('dependabilityTitle', `Dependability (+${gain})`, { gain }),
    desc: job.isExecutive
      ? say('dependabilityExecutive', `Steadily builds +${gain} Dependability through executive ownership and problem solving.`, { gain })
      : job.isMiddleManagement
        ? say('dependabilityMiddle', `Steadily builds +${gain} Dependability through demonstrated leadership.`, { gain })
        : say('dependabilityNormal', `Steadily builds +${gain} Dependability through demonstrated reliability.`, { gain })
  };
}
