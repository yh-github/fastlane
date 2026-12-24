/**
 * What the work views show about a shift: names, colours, take-home pay, dress
 * code and why a mode is locked. Pure functions, shared by every work layout.
 */
import type { TFunction } from 'i18next';
import type { ControllerAction } from '../../../engine/gameController';
import type { CampaignBundle, JobDef } from '../../../engine/dataLoader';
import type { GameRules, PlayerState } from '../../../engine/gameState';
import {
  calcWorkShiftSummary, getWorkShiftModifiers,
  type WorkMode, type WorkShiftOption, type WorkShiftSummary
} from '../../../engine/jobEngine';
import { resolveWornClothes } from '../../../engine/clothes';
import { processRentDebt } from '../../../engine/economyEngine';
import { hasJobTag } from '../../../engine/jobTags';
import { translateEngineText } from '../../../locales/engineText';
import { scopedTranslate } from '../../scopedTranslate';

const DEFAULT_SHIFT_HOURS = 6;

/** What every work layout is given. */
export interface WorkViewProps {
  player: PlayerState;
  job: JobDef;
  campaign?: CampaignBundle;
  rules?: GameRules;
  busyLocations?: Record<string, boolean>;
  onAction: (action: ControllerAction) => void;
  onClose?: () => void;
  modalRef?: React.RefObject<HTMLDivElement | null>;
}

type ShiftContext = Pick<WorkViewProps, 'player' | 'job' | 'campaign' | 'rules' | 'busyLocations'>;

export function describeWorkplace({ job, campaign, rules, busyLocations }: Omit<ShiftContext, 'player'>) {
  const effectiveRules = rules || campaign?.config?.gameRules;
  return {
    rules: effectiveRules,
    shiftHours: campaign?.config?.timeRules?.workSessionCost ?? DEFAULT_SHIFT_HOURS,
    isBusy: Boolean(effectiveRules?.enableBusyWeeks && job.locationId && busyLocations?.[job.locationId]),
    isHelpful: effectiveRules?.helpfulUI !== false,
  };
}

export function summarizeShift(context: ShiftContext): WorkShiftSummary {
  const { player, job, campaign } = context;
  const { rules, shiftHours, isBusy } = describeWorkplace(context);
  return calcWorkShiftSummary(player, job, shiftHours, rules, campaign?.config?.statRules, campaign?.education, campaign, isBusy);
}

export function getModeBadges({ player, job, campaign, rules }: ShiftContext, mode: WorkShiftOption, summary: WorkShiftSummary) {
  return mode.modifiers || getWorkShiftModifiers(player, job, mode, summary, {
    rules: rules || campaign?.config?.gameRules,
    statRules: campaign?.config?.statRules,
    campaignEducation: campaign?.education,
    campaign,
  });
}

// ── Modes ───────────────────────────────────────────────────────────────────

export interface WorkModeMeta {
  actionName: string;
  shortName: string;
  icon: string;
  themeColor: string;
  glowColor: string;
}

const isInitiative = (mode: WorkMode) => mode === 'show_initiative' || mode === 'innovate';

export function getWorkModeMeta(mode: WorkMode, job: JobDef, t: TFunction): WorkModeMeta {
  const isClinical = hasJobTag(job, 'clinical');
  switch (mode) {
    case 'look_busy':
      return {
        ...(isClinical ? {
          actionName: t('workStation.actionCharting', { defaultValue: 'Charting' }),
          shortName: t('workStation.shortCharting', { defaultValue: 'Charting' }),
          icon: '📋',
        } : {
          actionName: t('workStation.actionLookBusy', { defaultValue: 'Coast' }),
          shortName: t('workStation.shortLookBusy', { defaultValue: 'Coast' }),
          icon: '👀',
        }),
        themeColor: '#f59e0b',
        glowColor: 'rgba(245, 158, 11, 0.35)',
      };
    case 'face_time':
      return {
        ...(isClinical ? {
          actionName: t('workStation.actionGrandRounds', { defaultValue: 'Grand Rounds' }),
          shortName: t('workStation.shortGrandRounds', { defaultValue: 'Rounds' }),
          icon: '🩺',
        } : {
          actionName: t('workStation.actionFaceTime', { defaultValue: 'Network' }),
          shortName: t('workStation.shortFaceTime', { defaultValue: 'Network' }),
          icon: '🤝',
        }),
        themeColor: '#0ea5e9',
        glowColor: 'rgba(14, 165, 233, 0.35)',
      };
    case 'show_initiative':
    case 'innovate':
      return {
        actionName: t('workStation.actionShowInitiative', { defaultValue: 'Initiative' }),
        shortName: t('workStation.shortShowInitiative', { defaultValue: 'Initiative' }),
        icon: '🌟',
        themeColor: '#a855f7',
        glowColor: 'rgba(168, 85, 247, 0.35)',
      };
    default:
      return {
        actionName: t('workStation.actionWorkWork', { defaultValue: 'Work Shift' }),
        shortName: t('workStation.shortWorkWork', { defaultValue: 'Work' }),
        icon: '💼',
        themeColor: '#10b981',
        glowColor: 'rgba(16, 185, 129, 0.35)',
      };
  }
}

/** The player has the time and the strength for this mode, and it is not locked. */
export function canWorkMode(player: PlayerState, mode: WorkShiftOption): boolean {
  return player.hoursRemaining > 0
    && (player.physicalCondition ?? 50) - mode.physCost >= 1
    && (player.mentalCondition ?? 50) - mode.mentalCost >= 1
    && !mode.disabled;
}

/** What is left of a wage after the part that goes towards overdue rent. */
export function calcTakeHomePay(player: PlayerState, wage: number): number {
  if (!player.rentDebt) return wage;
  const [, takeHomePay] = processRentDebt(player, wage);
  return takeHomePay;
}

/** "$12/hr", with the length of the shift when `hours` is given. */
export function formatWage(wage: number, hours: string | undefined, t: TFunction): string {
  const text = t('shiftView.wage', { wage, defaultValue: `$${wage}/hr` });
  return hours === undefined ? text : `${text} ${t('shiftView.shiftLength', { hours, defaultValue: `(⏳${hours}h)` })}`;
}

export interface LockedReason { title: string; reason: string }

export function explainLockedMode(mode: WorkShiftOption, job: JobDef, player: PlayerState, t: TFunction): LockedReason {
  const reqExp = (job.requirements?.experience ?? 0) + 10;
  const describeReason = () => {
    if (mode.disabledReasonKey) {
      return t(mode.disabledReasonKey, { reqExp, defaultValue: 'You need more experience before you can perform this action.' });
    }
    if (isInitiative(mode.id)) {
      return t('workStation.initiativeNeedExp', {
        reqExp,
        current: player.experience ?? 0,
        defaultValue: `Requires at least ${reqExp} experience to show initiative (you have ${player.experience ?? 0}).`,
      });
    }
    return t('workStation.modeDisabledReason', { defaultValue: 'This work mode is currently unavailable.' });
  };
  return {
    title: isInitiative(mode.id)
      ? t('workStation.initiativeLockedTitle', { defaultValue: 'Show Initiative Unavailable' })
      : t('workStation.modeUnavailableTitle', { defaultValue: 'Action Unavailable' }),
    reason: describeReason(),
  };
}

export function describeFatigueCost(mode: WorkShiftOption): string {
  return mode.mentalCost > 0 ? `-${mode.physCost} 💪, -${mode.mentalCost} 🧠` : `-${mode.physCost} 💪`;
}

/** The causes of a possible mistake, or the total when none stands out. */
export function describeMistakeCauses(mode: WorkShiftOption, totalPercent: string, t: TFunction): string {
  const say = scopedTranslate(t, 'shiftView');
  const causes = (mode.modifierBreakdown?.mistakeBreakdown ?? [])
    .filter(cause => cause.isTriggered)
    .map(cause => `${translateEngineText(t, cause.label)}: ${(cause.chance * 100).toFixed(1)}%`);
  return causes.join(' | ') || say('mistakeRisk', `Mistake Risk: ${totalPercent}%`, { percent: totalPercent });
}

/** Badges are mostly signs and numbers, so only their few words are translated, one by one. */
export function translateBadge(label: string, t: TFunction): string {
  const text = label.replace(/[A-Za-z]+/g, word => t(`shiftBadgeWord.${word.toLowerCase()}`, { defaultValue: word }));
  return t('shiftView.badge', { text, defaultValue: text });
}

// ── Dress code ──────────────────────────────────────────────────────────────

const DRESS_RANK: Record<string, number> = { casual: 1, dress: 2, business: 3 };

export interface DressCode { isMet: boolean; label: string }

export function describeDressCode(player: PlayerState, job: JobDef, t: TFunction): DressCode {
  const say = scopedTranslate(t, 'shiftView');
  const required = job.requirements?.uniform || 'casual';
  const worn = resolveWornClothes(player.inventory) ?? 'none';
  const isMet = (DRESS_RANK[worn] ?? 0) >= (DRESS_RANK[required] ?? 0);
  const style = required === 'business' ? say('dressBusiness', 'Business')
    : required === 'dress' ? say('dressDress', 'Dress')
      : say('dressCasual', 'Casual');
  return { isMet, label: isMet ? `👔 ${style}` : say('wrongAttire', `⚠️ Attire (${style})`, { style }) };
}
