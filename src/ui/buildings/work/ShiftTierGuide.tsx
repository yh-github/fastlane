import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { JobDef } from '../../../engine/dataLoader';
import type { WorkShiftSummary } from '../../../engine/jobEngine';
import { hasJobTag } from '../../../engine/jobTags';
import { scopedTranslate } from '../../scopedTranslate';

const PROGRESS_LOOK = {
  normal: { background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)', color: '#cbd5e1' },
  grind: { background: 'rgba(245, 158, 11, 0.2)', border: '1px solid #f59e0b', color: '#fde68a' },
  overtime: { background: 'rgba(239, 68, 68, 0.2)', border: '1px solid #ef4444', color: '#fca5a5' },
};

/** How far into the day's shifts the player is. */
export function ShiftProgress({ summary }: { summary: WorkShiftSummary }) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'shiftTiers');
  const notes = {
    normal: say('noteNormal', 'Baseline Fatigue'),
    grind: say('noteGrind', '⚡ GRIND TIER (+1.0 🧠 Mental Cost Active)'),
    overtime: say('noteOvertime', '🔥 OVERTIME TIER (Doubled Fatigue & Permanent Stat Drop!)'),
  };
  return (
    <div style={{
      ...PROGRESS_LOOK[summary.tier],
      padding: '6px 12px',
      borderRadius: '6px',
      fontSize: '0.78rem',
      fontWeight: 'bold',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }}>
      <span>{say('progress', `Current Progress: Shift #${summary.actionCount}`, { shift: summary.actionCount })}</span>
      <span>{notes[summary.tier]}</span>
    </div>
  );
}

function Tier({ title, color, background, border, children }: { title: string; color: string; background: string; border: string; children: ReactNode }) {
  return (
    <div style={{ background, border: `1px solid ${border}`, borderRadius: '6px', padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <strong style={{ color, fontSize: '0.76rem' }}>{title}</strong>
      {children}
    </div>
  );
}

const line = (color: string): CSSProperties => ({ color, lineHeight: '1.3' });
const strong = (color: string): CSSProperties => ({ color, fontWeight: 'bold' });

/** What working more shifts in a turn does to the player. */
export function ShiftTierGuide({ job }: { job: JobDef }) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'shiftTiers');
  const isFrontline = hasJobTag(job, 'frontline_service');
  const isHeavyPhysical = hasJobTag(job, 'heavy_physical');
  return (
    <div style={{
      background: 'rgba(15, 23, 42, 0.75)',
      border: '1px solid rgba(255, 255, 255, 0.12)',
      borderRadius: '10px',
      padding: '12px 14px',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px'
    }}>
      <h4 style={{ margin: 0, fontSize: '0.88rem', color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {say('title', '⚡ Shift Fatigue Tiers (Normal → Grind → Overtime)')}
      </h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', fontSize: '0.74rem' }}>
        <Tier title={say('normal', '🟢 Shifts 1–3')} color="#34d399" background="rgba(16, 185, 129, 0.08)" border="rgba(16, 185, 129, 0.25)">
          <div style={line('#cbd5e1')}>• 1.0 💪, 0.0 🧠</div>
          <div style={line('#94a3b8')}>{say('normalWear', '• Zero wear & tear')}</div>
          {isFrontline && <div style={strong('#67e8f9')}>{say('normalSocial', '• +1 👥 Social')}</div>}
        </Tier>
        <Tier title={say('grind', '⚡ Shifts 4–7 (Grind)')} color="#fbbf24" background="rgba(245, 158, 11, 0.08)" border="rgba(245, 158, 11, 0.35)">
          <div style={{ ...line('#fbbf24'), fontWeight: 'bold' }}>{say('grindMental', '• +1.0 🧠 Mental Drain')}</div>
          {isHeavyPhysical && <div style={strong('#f87171')}>{say('grindPhysical', '• -0.5 Max 💪 Condition')}</div>}
          {isFrontline && <div style={{ color: '#94a3b8' }}>{say('grindSocial', '• 0 👥 Social (burnout)')}</div>}
        </Tier>
        <Tier title={say('overtime', '🔥 Shifts 8+ (Overtime)')} color="#f87171" background="rgba(239, 68, 68, 0.12)" border="rgba(239, 68, 68, 0.4)">
          <div style={{ ...line('#f87171'), fontWeight: 'bold' }}>{say('overtimeCost', '• 2.0 💪, 2.0 🧠 (Doubled!)')}</div>
          <div style={{ ...line('#fca5a5'), fontWeight: 'bold' }}>{say('overtimeMax', '• -0.5 Max 💪 on ALL jobs!')}</div>
          {isFrontline && <div style={strong('#f87171')}>{say('overtimeSocial', '• -1 👥 Social penalty')}</div>}
        </Tier>
      </div>
    </div>
  );
}
