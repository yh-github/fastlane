import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { WorkMode } from '../../../engine/jobEngine';
import { formatHours } from '../../../engine/statMath';
import { scopedTranslate } from '../../scopedTranslate';
import { SelectedModePanel } from './SelectedModePanel';
import { useConsolePosition } from './useConsolePosition';
import { useSelectedWorkMode } from './useSelectedWorkMode';
import { useWorkDialogs } from './useWorkDialogs';
import { WorkModeOption } from './WorkModeOption';
import {
  calcTakeHomePay, canWorkMode, describeDressCode, formatWage, getModeBadges, getWorkModeMeta, summarizeShift,
  type WorkViewProps
} from './workShift';

export interface WorkConsolePopupProps extends WorkViewProps {
  selectedMode?: WorkMode;
  onSelectMode?: (mode: WorkMode) => void;
}

/** The movable work console: pick a way of working, see its outlook, and work the shift. */
export function WorkConsolePopup({ selectedMode: controlledMode, onSelectMode, ...view }: WorkConsolePopupProps) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'shiftView');
  const { player, job, onAction, onClose, modalRef } = view;
  const summary = summarizeShift(view);
  const { modes } = summary;
  const [selectedMode, selectMode] = useSelectedWorkMode(modes, controlledMode, onSelectMode);
  const { popupRef, position, width, isDragging, startDragging } = useConsolePosition(modalRef);
  const { dialogs, showHelp, explainLocked } = useWorkDialogs({ ...view, summary });

  const mode = modes.find(m => m.id === selectedMode) || modes[0];
  const meta = getWorkModeMeta(mode.id, job, t);
  const canAfford = canWorkMode(player, mode);
  const pay = calcTakeHomePay(player, mode.wage);

  return createPortal(
    <>
      {dialogs}
      <div
        ref={popupRef}
        className="work-console-popup"
        data-testid="work-console-popup"
        style={{
          position: 'fixed',
          left: position ? `${position.x}px` : '50%',
          top: position ? `${position.y}px` : '50%',
          transform: position ? 'none' : 'translate(-50%, -50%)',
          zIndex: 1050,
          width: `min(${width}px, calc(100vw - 16px))`,
          maxHeight: 'calc(100vh - 40px)',
          background: 'linear-gradient(165deg, rgba(15, 23, 42, 0.98) 0%, rgba(10, 15, 30, 0.99) 100%)',
          border: '1px solid rgba(56, 189, 248, 0.45)',
          borderRadius: '8px',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.75), 0 0 12px rgba(56, 189, 248, 0.15)',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          overflow: 'hidden',
          pointerEvents: 'auto',
          userSelect: 'none'
        }}
      >
        <div
          className="work-console-popup__header"
          onPointerDown={startDragging}
          title={t('workStation.dragHelp', { defaultValue: 'Click and drag to move window aside' })}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '4px 8px',
            background: 'linear-gradient(90deg, rgba(30, 41, 59, 0.95) 0%, rgba(15, 23, 42, 0.95) 100%)',
            borderBottom: '1px solid rgba(56, 189, 248, 0.25)',
            cursor: isDragging ? 'grabbing' : 'grab',
            touchAction: 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
            <span style={{ fontSize: '0.80rem', color: '#94a3b8', letterSpacing: '-1px' }}>⋮⋮</span>
            <span style={{ fontSize: '0.85rem' }}>💼</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 'bold', color: '#fff', lineHeight: 1.2 }}>
                {t(`job.${job.id}`, { defaultValue: job.title })}
              </span>
              <span style={{ fontSize: '0.66rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                {say('shiftNumber', `Shift #${summary.actionCount}`, { shift: summary.actionCount })}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
            <span style={{
              fontSize: '0.68rem',
              fontWeight: 'bold',
              color: 'var(--accent-cyan, #00e5ff)',
              background: 'rgba(0, 229, 255, 0.12)',
              padding: '1px 4px',
              borderRadius: '3px',
              border: '1px solid rgba(0, 229, 255, 0.3)'
            }}>
              {formatWage(player.currentWage || job.baseWage, undefined, t)}
            </span>
            {onClose && (
              <button
                data-testid="btn-close-work-wings"
                aria-label={say('closeConsole', 'Close Work Console')}
                onClick={onClose}
                data-no-drag
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  borderRadius: '3px',
                  color: '#94a3b8',
                  fontSize: '0.72rem',
                  cursor: 'pointer',
                  padding: '1px 4px',
                  fontWeight: 'bold',
                  lineHeight: '1'
                }}
                title={say('minimizeConsole', 'Minimize Work Console')}
              >
                <span data-testid="btn-close-work-console">✕</span>
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', padding: '4px 8px', flexShrink: 0 }}>
          {modes.map(option => (
            <WorkModeOption
              key={option.id}
              mode={option}
              job={job}
              player={player}
              isSelected={selectedMode === option.id}
              onSelect={() => selectMode(option.id)}
              onLocked={() => explainLocked(option)}
              onHelp={() => showHelp(option.id)}
            />
          ))}
        </div>

        <SelectedModePanel
          mode={mode}
          badges={getModeBadges(view, mode, summary)}
          summary={summary}
          dressCode={describeDressCode(player, job, t)}
        />

        <div style={{
          padding: '4px 8px 6px 8px',
          background: 'rgba(15, 23, 42, 0.95)',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          flexDirection: 'column',
          gap: '2px',
          flexShrink: 0
        }}>
          <button
            type="button"
            data-testid={`work-mode-${selectedMode}`}
            data-action-target={`work-${job.id}`}
            onClick={() => (mode.disabled ? explainLocked(mode) : onAction({ type: 'work', jobId: job.id, mode: mode.id }))}
            style={{
              width: '100%',
              height: '28px',
              padding: '0 8px',
              borderRadius: '5px',
              border: canAfford ? `1px solid ${meta.themeColor}` : '1px solid rgba(255, 255, 255, 0.15)',
              backgroundColor: canAfford ? meta.themeColor : '#334155',
              color: canAfford ? '#000' : '#94a3b8',
              fontWeight: 'bold',
              fontSize: '0.78rem',
              cursor: 'pointer',
              boxShadow: canAfford ? `0 1px 8px ${meta.glowColor}` : 'none',
              transition: 'all 0.12s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <span>{mode.disabled ? '🔒' : meta.icon}</span>
            <span>{meta.actionName}</span>
            <span>{pay > 0 ? `(+$${pay})` : '($0)'}</span>
          </button>

          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '0.62rem', color: '#94a3b8' }}>
            <span>{say('shiftHours', `⏳ ${formatHours(summary.hoursToWork)}h Shift`, { hours: formatHours(summary.hoursToWork) })}</span>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
