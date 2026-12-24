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
  const job = describeJob(context);
  const { physical, mental, executive } = job;
  const physicalRisk = `Physical mistake risk triggers below ${physical.threshold} Physical condition (${percent(physical.rate)} per point below ${physical.threshold}).`;
  const mentalRate = `${percent(mental.rate)} per point below ${mental.threshold}`;
  return {
    title: context.t('action.workModal.workWork', { defaultValue: 'Work Work (Standard Shift)' }),
    icon: '💼',
    badge: 'CORE SHIFT',
    themeColor: '#10b981',
    glowColor: 'rgba(16, 185, 129, 0.4)',
    fluff: 'Put your head down and grind through the queue. Reliable output earns steady respect and raises. The backbone of every business is the honest shift performed without shortcuts.',
    rationale: 'Represents focused, routine labor where personal reliability directly translates into career advancement and dependable income.',
    inputs: compact([
      {
        icon: '⏳',
        title: 'Shift Duration',
        desc: 'Consumes 6 hours per standard session (or remaining hours). Partial shifts prorate pay and fatigue proportionally.'
      },
      {
        icon: '💪',
        title: 'Physical Threshold',
        desc: `${job.isHeavyPhysical ? 'Heavy Physical' : 'Normal'} job: ${physicalRisk}`
      },
      {
        icon: '🧠',
        title: 'Mental Threshold',
        desc: job.isExecutive
          ? `Executive Management: Mental mistake risk triggers below elevated threshold of ${mental.threshold} Mental condition (${mentalRate}).`
          : `Mental mistake risk triggers below ${mental.threshold} Mental condition (${mentalRate}). If both conditions are low, mistake probabilities compound.`
      },
      job.isFrontline && {
        icon: '🏷️',
        title: 'Frontline Service Tag',
        desc: 'Working customer-facing shifts 1–3 builds +1 Social. Shifts 4–7 are neutral. Overtime (Shift 8+) drains -1 Social due to burnout.'
      },
      job.isTechnical && {
        icon: '🔧',
        title: 'Technical Tag',
        desc: 'Builds Technical Skill (+0.10 per Exp earned) to fulfill technical prerequisites for promotions.'
      },
      job.isManagement && {
        icon: '👔',
        title: 'Leadership Tag',
        desc: job.isExecutive
          ? `Awards +0.50 Leadership per Exp earned. Executive oversight brings high mental accountability: +1 weekly Dep decay, and mental mistakes trigger below ${mental.threshold} Mental.`
          : 'Awards +0.25 Leadership per Exp earned.'
      },
      job.isExecutive && {
        icon: '💼',
        title: 'Executive Experience Buffer',
        desc: `Requires a buffer of +${executive.margin} Experience above the role requirement (${job.requiredExperience} Exp). Falling below this safety buffer incurs a base executive blunder risk of ${percent(executive.rate)} per missing Experience point.`
      }
    ]),
    outputs: [
      {
        icon: '💵',
        title: 'Full Wages',
        desc: `Earns 100% of your hourly wage ($${job.wage}/hr) for all hours worked.`
      },
      {
        icon: '🤝',
        title: 'Dependability (+1.0)',
        desc: 'Builds vital Dependability needed to qualify for promotions, raises, and job security.'
      },
      {
        icon: '👌',
        title: 'Experience',
        desc: job.isHeavyPhysical ? 'Builds +0.5 Experience (halved on manual labor roles).' : 'Builds +1.0 Experience toward career advancement.'
      },
      {
        icon: '⚠️',
        title: 'Mistake Demerits',
        desc: 'Mistakes reduce your max condition by -1, add a location demerit, and risk immediate termination on 3 mistakes in one turn.'
      }
    ],
    tips: [
      'Best used early in the turn when your energy is high (> 20 Physical & Mental) to bank steady wages safely.',
      'Prioritize this mode when you need Dependability to meet the requirements for an upcoming raise or promotion.',
      'Watch out when entering Grind (Shift 4+) or Overtime (Shift 8+) as fatigue penalties increase significantly.'
    ]
  };
}

function guideToLookingBusy(context: GuideContext): WorkModeGuide {
  const job = describeJob(context);
  return {
    title: context.t('action.workModal.lookBusy', { defaultValue: 'Look Busy (Coasting & Rest)' }),
    icon: '👀',
    badge: 'ENERGY CONSERVATION',
    themeColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.4)',
    fluff: 'Shuffle papers, keep spreadsheets open, and master the art of looking swamped while resting your legs. In large workplaces, looking productive is half the battle.',
    rationale: 'Real-world pacing. Sometimes survival requires doing the bare minimum to stay afloat and conserve energy for what matters.',
    inputs: compact([
      {
        icon: '💪',
        title: 'Reduced Fatigue',
        desc: 'Drains only 50% of the normal physical cost, letting you rest your body while staying on the clock.'
      },
      {
        icon: '🧠',
        title: 'Half Mental Drain',
        desc: 'Reduces mental fatigue drain by half, significantly lowering the risk of cognitive mistakes.'
      },
      job.isMiddleManagement && {
        icon: '🚫',
        title: 'Middle Management Restriction',
        desc: 'Disabled! Supervisors are closely scrutinized and cannot afford to coast visibly.'
      },
      job.isHeavyPhysical && {
        icon: '⚠️',
        title: 'Heavy Physical Penalty',
        desc: 'Harder to fake manual labor on the floor; incurs an immediate -1.0 Dependability penalty.'
      }
    ]),
    outputs: compact([
      job.isFrontline && {
        icon: '👥',
        title: 'Frontline Service Penalty (-1 Social)',
        desc: 'Coasting and ignoring customers in customer-facing roles damages your reputation (-1 Social standing).'
      },
      {
        icon: '💵',
        title: 'Full Wages',
        desc: `You still collect your full hourly wage ($${job.wage}/hr) for coasting through the shift.`
      },
      {
        icon: '🤝',
        title: 'No Dependability Growth',
        desc: 'Awards +0 Dependability (or -1.0 on heavy physical jobs). Your supervisor notices you are coasting.'
      },
      {
        icon: '👌',
        title: 'No Experience Gain',
        desc: 'Awards +0 Experience. You cannot sharpen your skills while doing the bare minimum.'
      }
    ]),
    tips: compact([
      job.isFrontline && 'Warning: Looking busy on Frontline Service jobs costs -1 Social standing because customers notice your absence!',
      `Ideal when your Physical condition drops below ${job.physical.threshold} and you need cash without risking devastating mistakes.`,
      'Great when your Dependability is already safely above your job requirements and you need to conserve stamina for studying or chores.',
      'Avoid this mode if you are actively working towards an upcoming promotion that requires Dependability gains.'
    ])
  };
}

function guideToFaceTime(context: GuideContext): WorkModeGuide {
  const job = describeJob(context);
  return {
    title: context.t('action.workModal.faceTime', { defaultValue: 'Face Time (Politics & Networking)' }),
    icon: '🤝',
    badge: 'CORPORATE POLITICS',
    themeColor: '#0ea5e9',
    glowColor: 'rgba(14, 165, 233, 0.4)',
    fluff: "Linger by the water cooler, chat up supervisors, and build alliances that open corporate doors. Success isn't just about what you know—it's about who you know.",
    rationale: 'Corporate ladder climbing where relationship-building and office politics substitute for raw technical output.',
    inputs: compact([
      {
        icon: '👥',
        title: 'Social Standing',
        desc: 'Higher current Social standing increases your probability of successfully impressing colleagues and winning alliances.'
      },
      job.isHeavyPhysical && {
        icon: '🚫',
        title: 'Manual Labor Restriction',
        desc: 'Disabled! There are no water coolers or political lounges on the assembly line or construction floor.'
      },
      job.isManagement && {
        icon: '👔',
        title: 'Executive Affinity',
        desc: 'Guarantees +0.15 Leadership growth on every successful Face Time session.'
      }
    ]),
    outputs: [
      {
        icon: '💵',
        title: 'Unpaid Shift ($0 Pay)',
        desc: 'Earns $0 wages. You are investing shift hours into political capital rather than billable output.'
      },
      {
        icon: '🧹',
        title: 'Clear 1 Workplace Demerit',
        desc: 'Clears 1 recorded mistake incident from your employment file at this workplace.'
      },
      {
        icon: '🤝',
        title: 'High Dependability Boost',
        desc: 'Builds +1.0 to +2.5 Dependability through visible presence and active loyalty displays.'
      },
      {
        icon: '👥',
        title: 'Social Skill Roll',
        desc: 'Rolls for +1 permanent Social stat growth to elevate your standing in the city.'
      }
    ],
    tips: [
      'Use when your bank balance is healthy and you want to fast-track promotions into high-paying management tiers.',
      'Great way to raise Social standing to unlock luxury housing or bypass strict interview requirements.',
      'Remember that it pays $0! Always ensure you have enough savings to cover upcoming rent and food.'
    ]
  };
}

function guideToInitiative(context: GuideContext): WorkModeGuide {
  const job = describeJob(context);
  const { social, executive } = job;
  const experience = context.player.experience;
  const neededExperience = job.requiredExperience + 10;
  const isExperienced = (experience ?? 0) >= neededExperience;
  return {
    title: context.t('action.workModal.showInitiative', { defaultValue: 'Show Initiative (Dynamic Initiative Deck & Problem Solving)' }),
    icon: '🌟',
    badge: 'INITIATIVE DECK',
    themeColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.4)',
    fluff: "Step up, take charge of unresolved problems, and demonstrate initiative. Draw strategic initiative cards tailored to your job tier and workplace. It's demanding and earns lower base wages, but awards powerful tailored bonuses and career standing.",
    rationale: 'Agency-driven initiative mini-game: draw cards (choose 1) scaled to job requirements. Build leadership, gain technical proficiency, pocket cash bounties, protect ethics to restore Mental health, or tackle high-stakes strategic crunch.',
    inputs: compact([
      isExperienced
        ? {
          icon: '👌',
          title: `Role Mastery Satisfied (${experience}/${neededExperience} Exp)`,
          desc: `You have ${experience} Experience (exceeds ${neededExperience}), qualifying you to step up and lead.`
        }
        : {
          icon: '❌',
          title: 'Role Mastery Required (+10 Exp above job req)',
          desc: `You need at least ${neededExperience} Experience (+10 above job requirement) before you can show initiative.`
        },
      {
        icon: '💪',
        title: 'High Physical & Mental Strain',
        desc: 'Costs 1.5x standard Physical fatigue and +2.0 extra Mental strain as you take on extra responsibilities.'
      },
      {
        icon: '👥',
        title: 'Social Mistake Vulnerability',
        desc: job.isFrontline
          ? `Frontline Service: Social mistake threshold is ${social.threshold} (elevated frontline standard). When below ${social.threshold} Social, mistake risk increases by ${percent(social.rate, 2)} per missing point.`
          : `Standard Job: Social mistake threshold is ${social.threshold}. Low Social (below ${social.threshold}) risks awkward friction and workplace incidents (${percent(social.rate, 2)}/pt).`
      },
      job.isExecutive && {
        icon: '💼',
        title: 'Executive Experience Buffer',
        desc: `Executive oversight requires a buffer of +${executive.margin} Experience above the job requirement (${job.requiredExperience} Exp). Each point below this buffer adds ${percent(executive.rate)} base blunder risk.`
      }
    ]),
    outputs: [
      {
        icon: '🃏',
        title: 'Dynamic Initiative Cards (Choose 1)',
        desc: 'Draws 2 cards (Tier 1 & 2 jobs) or 3 cards (Executive Manager jobs). Archetypes include: Leadership (👔), Technical / DIY (🔧), Role Mastery / Exp (📈), Cash Bounties (💵, near merit cap), Ethics & Integrity (🧠, +Mental recovery), and high-stakes Strategic Crunch (⚠️).'
      },
      {
        icon: '🌟',
        title: job.isExecutive ? 'Workplace Standing (+2 Merits, +10% Employability)' : 'Workplace Standing (+1 Merit, +5% Employability)',
        desc: 'Builds Workplace Merits at this employer: adds +5% employability per merit on all jobs here, discounts adjacent job requirements by -2 Dep & -2 Exp per merit, and expands firing buffer.'
      },
      describeInitiativeDependability(job),
      {
        icon: '💵',
        title: 'Base Pay (40% Wages)',
        desc: `Earns 40% of standard hourly wage ($${Math.floor(job.wage * 0.4)}/hr) in addition to any card cash rewards. You are investing time into solving problems rather than routine queue work.`
      }
    ],
    tips: [
      'Use Show Initiative to erase damaging mistake incidents before your employer disciplines or fires you.',
      'Low on Mental condition? Look for Ethics & Aesthetics cards (🧘) to restore Mental condition (+Mental).',
      'Executive positions draw 3 cards with high stakes: Strategic Crunch cards offer massive payouts but cost Mental/Social/Cash and expose you to burnout mistakes.',
      'Workplaces with technical jobs offer Technical cards (🔧), letting you build tech skills even in non-technical roles.'
    ]
  };
}

function describeInitiativeDependability(job: { isExecutive: boolean; isMiddleManagement: boolean }): GuideEntry {
  const [gain, means] = job.isExecutive
    ? ['2.0', 'executive ownership and problem solving']
    : job.isMiddleManagement
      ? ['1.5', 'demonstrated leadership']
      : ['1.0', 'demonstrated reliability'];
  return {
    icon: '🤝',
    title: `Dependability (+${gain})`,
    desc: `Steadily builds +${gain} Dependability through ${means}.`
  };
}
