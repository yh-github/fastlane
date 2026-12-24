import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkShiftModifierBadge, WorkShiftOption, WorkShiftSummary } from '../../../engine/jobEngine';
import { scopedTranslate } from '../../scopedTranslate';
import { describeFatigueCost, describeMistakeCauses, translateBadge, type DressCode } from './workShift';

const TIER_COST_COLOR = { normal: '#fca5a5', grind: '#fbbf24', overtime: '#f87171' };
const tierTagStyle: CSSProperties = { fontSize: '0.60rem', fontWeight: 'bold', padding: '0 4px', borderRadius: '3px' };
const recordStyle: CSSProperties = { fontSize: '0.58rem', padding: '0 3px', borderRadius: '2px', fontWeight: 'bold' };

/** What the chosen way of working costs, risks and brings. */
export function SelectedModePanel({ mode, badges, summary, dressCode }: {
  mode: WorkShiftOption;
  badges: WorkShiftModifierBadge[];
  summary: WorkShiftSummary;
  dressCode: DressCode;
}) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'shiftView');
  const { tier, turnMistakes, locationMistakes } = summary;
  // toFixed drops floating point noise, which would otherwise round x.5% down.
  const mistakePercent = Math.round(Number(((mode.totalMistakeChance ?? 0) * 100).toFixed(6)));

  return (
    <div
      data-testid="selected-mode-modifiers-panel"
      style={{
        margin: '2px 8px',
        padding: '3px 6px',
        background: 'rgba(15, 23, 42, 0.85)',
        border: '1px solid rgba(56, 189, 248, 0.25)',
        borderRadius: '5px',
        display: 'flex',
        flexDirection: 'column',
        gap: '3px',
        flexShrink: 0
      }}
    >
      {/* Cost and mistake risk */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.66rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          {tier === 'grind' && (
            <span style={{ ...tierTagStyle, background: 'rgba(245, 158, 11, 0.25)', color: '#f59e0b', border: '1px solid #f59e0b' }}>
              {say('grind', '⚡ GRIND')}
            </span>
          )}
          {tier === 'overtime' && (
            <span style={{ ...tierTagStyle, background: 'rgba(239, 68, 68, 0.25)', color: '#ef4444', border: '1px solid #ef4444' }}>
              {say('overtime', '🔥 OVERTIME')}
            </span>
          )}
          <span dir="ltr" style={{ color: TIER_COST_COLOR[tier], fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '3px' }}>
            {describeFatigueCost(mode)}
          </span>
        </div>

        {mistakePercent > 0 && (
          <span
            data-testid="selected-mode-mistake-risk"
            title={describeMistakeCauses(mode, String(mistakePercent), t)}
            style={{
              color: '#f87171',
              fontWeight: 'bold',
              fontSize: '0.62rem',
              background: 'rgba(239, 68, 68, 0.2)',
              padding: '0 4px',
              borderRadius: '3px',
              border: '1px solid #ef4444',
              whiteSpace: 'nowrap'
            }}
          >
            {say('risk', `⚠️ ${mistakePercent}% Risk`, { percent: mistakePercent })}
          </span>
        )}
      </div>

      <div
        data-testid="selected-mode-active-badges"
        style={{ display: 'flex', flexWrap: 'wrap', gap: '3px', alignItems: 'center', minHeight: '18px' }}
      >
        {badges.map(badge => (
          <span
            key={badge.key}
            data-testid={`modifier-badge-${badge.key}`}
            style={{
              fontSize: '0.60rem',
              fontWeight: 'bold',
              padding: '0 3px',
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

      {/* Dress code and record at this job */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: '0.62rem',
        borderTop: '1px solid rgba(255, 255, 255, 0.06)',
        paddingTop: '2px',
        color: '#94a3b8'
      }}>
        <span style={{ color: dressCode.isMet ? '#94a3b8' : '#ef4444', fontWeight: 600 }}>{dressCode.label}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {turnMistakes > 0 && (
            <span style={{
              ...recordStyle,
              background: turnMistakes >= 2 ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.2)',
              color: '#fca5a5',
              border: '1px solid #ef4444'
            }}>
              {say('mistakes', `⚠️ ${turnMistakes}/3 Mistakes`, { amount: turnMistakes })}
            </span>
          )}
          {locationMistakes > 0 && (
            <span style={{ ...recordStyle, background: 'rgba(245, 158, 11, 0.2)', color: '#fcd34d', border: '1px solid #f59e0b' }}>
              {say('demerits', `⚠️ ${locationMistakes} Demerits`, { amount: locationMistakes })}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
