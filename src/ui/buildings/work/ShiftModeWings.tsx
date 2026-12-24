import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { WorkMode, WorkShiftSummary } from '../../../engine/jobEngine';
import { scopedTranslate } from '../../scopedTranslate';
import { ShiftModeCard } from './ShiftModeCard';
import { useWorkDialogs } from './useWorkDialogs';
import { describeDressCode, summarizeShift, type WorkViewProps } from './workShift';
import { useWingAnchor, WageHeading, wingHeaderStyle, WorkWing } from './WorkWing';

const LEFT_MODES: WorkMode[] = ['work_work', 'look_busy'];
const RIGHT_MODES: WorkMode[] = ['face_time', 'show_initiative', 'innovate'];

/** The work modes as cards on both sides of the building window. */
export function ShiftModeWings(props: WorkViewProps) {
  const { t } = useTranslation();
  const { player, job, modalRef, onClose } = props;
  const summary = summarizeShift(props);
  const { dialogs, showHelp, explainLocked } = useWorkDialogs({ ...props, summary });
  const { anchor, isArmed } = useWingAnchor(modalRef);
  const dressCode = describeDressCode(player, job, t);

  const wingStyle: CSSProperties = {
    visibility: anchor ? 'visible' : 'hidden',
    pointerEvents: anchor && isArmed ? 'auto' : 'none'
  };
  const renderCards = (modes: WorkMode[]) => summary.modes.filter(mode => modes.includes(mode.id)).map(mode => (
    <ShiftModeCard
      key={mode.id}
      view={props}
      mode={mode}
      summary={summary}
      isInWing
      onHelp={() => showHelp(mode.id)}
      onLocked={() => explainLocked(mode)}
    />
  ));

  return (
    <>
      {dialogs}
      {createPortal(
        <>
          <WorkWing side="left" anchor={anchor} style={wingStyle}>
            <div style={{ ...wingHeaderStyle, flexDirection: 'column', gap: '2px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <WageHeading wage={player.currentWage || job.baseWage} />
              </div>
              <div style={{ fontSize: '0.60rem', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
                <span style={{ color: dressCode.isMet ? '#94a3b8' : '#ef4444' }}>{dressCode.label}</span>
              </div>
            </div>
            {renderCards(LEFT_MODES)}
          </WorkWing>

          <WorkWing side="right" anchor={anchor} style={wingStyle}>
            <ShiftStatusHeader summary={summary} onClose={onClose} />
            {renderCards(RIGHT_MODES)}
          </WorkWing>
        </>,
        document.body
      )}
    </>
  );
}

const TIER_BACKGROUND = {
  normal: 'rgba(15, 23, 42, 0.96)',
  grind: 'linear-gradient(135deg, rgba(69, 39, 10, 0.96) 0%, rgba(26, 18, 10, 0.98) 100%)',
  overtime: 'linear-gradient(135deg, rgba(69, 10, 10, 0.96) 0%, rgba(24, 10, 15, 0.98) 100%)',
};

function StatusTag({ color, background, border, children }: { color: string; background: string; border: string; children: React.ReactNode }) {
  return (
    <span style={{ background, color, border: `1px solid ${border}`, padding: '1px 3px', borderRadius: '3px', fontWeight: 'bold' }}>
      {children}
    </span>
  );
}

function ShiftStatusHeader({ summary, onClose }: { summary: WorkShiftSummary; onClose?: () => void }) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'shiftView');
  const { tier, turnMistakes, locationMistakes, locationInitiatives } = summary;
  const tierTagStyle: CSSProperties = { fontSize: '0.58rem', fontWeight: 'bold', padding: '1px 3px', borderRadius: '3px' };
  return (
    <div style={{ ...wingHeaderStyle, background: TIER_BACKGROUND[tier], flexDirection: 'column', gap: '3px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span style={{ fontSize: '0.70rem', fontWeight: 'bold', color: '#fff' }}>
            {say('shiftNumber', `Shift #${summary.actionCount}`, { shift: summary.actionCount })}
          </span>
          {tier === 'grind' && <span style={{ ...tierTagStyle, background: 'rgba(245, 158, 11, 0.25)', color: '#f59e0b', border: '1px solid #f59e0b' }}>{say('grind', '⚡ GRIND')}</span>}
          {tier === 'overtime' && <span style={{ ...tierTagStyle, background: 'rgba(239, 68, 68, 0.25)', color: '#ef4444', border: '1px solid #ef4444' }}>{say('overtime', '🔥 OVERTIME')}</span>}
        </div>
        {onClose && (
          <button
            data-testid="btn-close-work-wings"
            aria-label={say('closeConsole', 'Close Work Console')}
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              fontSize: '0.80rem',
              cursor: 'pointer',
              padding: '0 2px',
              fontWeight: 'bold'
            }}
            title={say('minimizeConsole', 'Minimize Work Console')}
          >
            <span data-testid="btn-close-work-console" style={{ display: 'contents' }}>✕</span>
          </button>
        )}
      </div>
      {(turnMistakes > 0 || locationMistakes > 0 || locationInitiatives > 0) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px', fontSize: '0.58rem' }}>
          {turnMistakes > 0 && (
            <StatusTag color="#fca5a5" background={turnMistakes >= 2 ? 'rgba(239, 68, 68, 0.4)' : 'rgba(239, 68, 68, 0.2)'} border="#ef4444">
              {say('mistakes', `⚠️ ${turnMistakes}/3 Mistakes`, { amount: turnMistakes })}
            </StatusTag>
          )}
          {locationMistakes > 0 && (
            <StatusTag color="#fcd34d" background="rgba(245, 158, 11, 0.2)" border="#f59e0b">
              {say('demerits', `⚠️ ${locationMistakes} Demerits`, { amount: locationMistakes })}
            </StatusTag>
          )}
          {locationInitiatives > 0 && (
            <StatusTag color="#7dd3fc" background="rgba(56, 189, 248, 0.2)" border="#38bdf8">
              {say('standing', `🌟 ${locationInitiatives} Standing`, { amount: locationInitiatives })}
            </StatusTag>
          )}
        </div>
      )}
    </div>
  );
}
