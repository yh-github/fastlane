import { useTranslation } from 'react-i18next';
import type { WorkShiftOption, WorkShiftSummary } from '../../../engine/jobEngine';
import { formatHours } from '../../../engine/statMath';
import {
  calcTakeHomePay, canWorkMode, describeFatigueCost, describeMistakeCauses, getModeBadges, getWorkModeMeta,
  translateBadge, type WorkViewProps
} from './workShift';

interface ShiftModeCardProps {
  view: WorkViewProps;
  mode: WorkShiftOption;
  summary: WorkShiftSummary;
  /** Cards in a wing grow with their content; cards in the grid keep one height. */
  isInWing: boolean;
  onHelp: () => void;
  onLocked: () => void;
}

const TIER_LOOK = {
  normal: { icon: '', color: '#fca5a5' },
  grind: { icon: '⚡ ', color: '#fbbf24' },
  overtime: { icon: '🔥 ', color: '#f87171' },
};

/** One way of working a shift, with what it costs, risks and pays. */
export function ShiftModeCard({ view, mode, summary, isInWing, onHelp, onLocked }: ShiftModeCardProps) {
  const { t } = useTranslation();
  const { player, job, onAction } = view;
  const meta = getWorkModeMeta(mode.id, job, t);
  const canAfford = canWorkMode(player, mode);
  const isWorkWork = mode.id === 'work_work';
  const mistakeChance = mode.totalMistakeChance ?? 0;
  const mistakePercent = (mistakeChance * 100).toFixed(1);
  const tierLook = TIER_LOOK[summary.tier];

  return (
    <div
      className="work-shift-card"
      style={{
        background: canAfford
          ? 'linear-gradient(165deg, rgba(20, 28, 48, 0.96) 0%, rgba(10, 15, 28, 0.98) 100%)'
          : 'linear-gradient(165deg, rgba(15, 20, 32, 0.8) 0%, rgba(8, 12, 20, 0.85) 100%)',
        border: canAfford
          ? `${isWorkWork ? '2px' : '1.5px'} solid ${meta.themeColor}`
          : '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '10px',
        padding: '6px 7px',
        height: isInWing ? 'auto' : '128px',
        minHeight: isInWing ? '136px' : '128px',
        maxHeight: isInWing ? 'none' : '135px',
        boxSizing: 'border-box',
        boxShadow: canAfford
          ? (isWorkWork ? `0 0 14px ${meta.glowColor}, 0 4px 12px rgba(0,0,0,0.6)` : `0 4px 10px rgba(0,0,0,0.5)`)
          : 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '5px',
        opacity: canAfford ? 1 : 0.7,
        overflow: isInWing ? 'visible' : 'hidden'
      }}
    >
      {/* Title, duration and help */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
        <span style={{ fontSize: '0.68rem', fontWeight: 'bold', color: meta.themeColor, display: 'flex', alignItems: 'center', gap: '3px' }}>
          <span>{meta.icon}</span>
          <span>{meta.actionName}</span>
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
          <span
            style={{
              fontSize: '0.62rem',
              fontWeight: 'bold',
              padding: '1px 4px',
              borderRadius: '4px',
              backgroundColor: 'rgba(0, 0, 0, 0.45)',
              color: '#cbd5e1'
            }}
          >
            {t('shiftView.hours', { hours: formatHours(summary.hoursToWork), defaultValue: `⏳ ${formatHours(summary.hoursToWork)} hrs` })}
          </span>
          <button
            type="button"
            data-testid={`help-btn-${mode.id}`}
            onClick={(e) => {
              e.stopPropagation();
              onHelp();
            }}
            title={t('workStation.helpTooltip', { defaultValue: 'View strategy, lore & mechanics' })}
            style={{
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              background: 'rgba(56, 189, 248, 0.15)',
              border: '1px solid #38bdf8',
              color: '#38bdf8',
              fontSize: '0.64rem',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#38bdf8';
              e.currentTarget.style.color = '#000';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(56, 189, 248, 0.15)';
              e.currentTarget.style.color = '#38bdf8';
            }}
          >
            ?
          </button>
        </div>
      </div>

      {/* Fatigue cost and mistake risk */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.66rem', flexShrink: 0 }}>
        <span dir="ltr" style={{ color: tierLook.color, fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '2px' }}>
          {tierLook.icon}{describeFatigueCost(mode)}
        </span>
        {mistakeChance > 0 && (
          <span
            title={describeMistakeCauses(mode, mistakePercent, t)}
            style={{
              color: '#f87171',
              fontWeight: 'bold',
              fontSize: '0.62rem',
              background: 'rgba(239, 68, 68, 0.2)',
              padding: '1px 4px',
              borderRadius: '3px',
              border: '1px solid #ef4444',
              whiteSpace: 'nowrap'
            }}
          >
            ⚠️ {mistakePercent}%
          </span>
        )}
      </div>

      {/* Active modifiers */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px', alignItems: 'center', minHeight: '20px' }}>
        {getModeBadges(view, mode, summary).map(badge => (
          <span
            key={badge.key}
            style={{
              fontSize: '0.62rem',
              fontWeight: 'bold',
              padding: '1px 4px',
              borderRadius: '3px',
              backgroundColor: badge.bg,
              color: badge.color,
              border: `1px solid ${badge.border}`,
              whiteSpace: badge.wrap ? 'normal' : 'nowrap',
              lineHeight: '1.2'
            }}
          >
            {translateBadge(badge.label, t)}
          </span>
        ))}
      </div>

      <div style={{ flexShrink: 0 }}>
        <button
          id={`work-mode-${mode.id}`}
          data-testid={`work-mode-${mode.id}`}
          data-action-target={isWorkWork ? `work-${job.id}` : undefined}
          onClick={() => (mode.disabled ? onLocked() : onAction({ type: 'work', jobId: job.id, mode: mode.id }))}
          style={{
            width: '100%',
            padding: '6px 4px',
            borderRadius: '6px',
            border: canAfford ? `1px solid ${meta.themeColor}` : '1px solid rgba(255, 255, 255, 0.15)',
            backgroundColor: canAfford ? meta.themeColor : '#334155',
            color: canAfford ? '#000000' : '#94a3b8',
            fontWeight: 'bold',
            fontSize: '0.72rem',
            cursor: 'pointer',
            boxShadow: canAfford ? `0 2px 8px ${meta.glowColor}` : 'none',
            transition: 'all 0.15s ease',
            lineHeight: '1.2'
          }}
          onMouseDown={(e) => {
            if (canAfford) e.currentTarget.style.transform = 'scale(0.97)';
          }}
          onMouseUp={(e) => {
            if (canAfford) e.currentTarget.style.transform = 'none';
          }}
        >
          {mode.disabled ? '🔒 ' : `${meta.icon} `}{meta.actionName} {mode.wage > 0 ? `(+$${calcTakeHomePay(player, mode.wage)})` : '($0)'}
        </button>
      </div>
    </div>
  );
}
