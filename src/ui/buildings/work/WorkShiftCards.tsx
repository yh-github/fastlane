import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { WorkMode } from '../../../engine/jobEngine';
import { formatHours } from '../../../engine/statMath';
import { ClassicShiftCard } from './ClassicShiftCard';
import { ShiftModeGrid } from './ShiftModeGrid';
import { ShiftModeWings } from './ShiftModeWings';
import { WorkConsolePopup } from './WorkConsolePopup';
import { describeWorkplace, formatWage, type WorkViewProps } from './workShift';
import { useWingAnchor, WageHeading, wingHeaderStyle, WorkWing } from './WorkWing';

export interface WorkShiftCardsProps extends WorkViewProps {
  layoutMode?: 'flanking' | 'grid' | 'popup';
  selectedMode?: WorkMode;
  onSelectMode?: (mode: WorkMode) => void;
}

/** Working a shift: picks the layout for the campaign's rules and the player's settings. */
export function WorkShiftCards({ layoutMode = 'grid', selectedMode, onSelectMode, ...view }: WorkShiftCardsProps) {
  const hasWorkModes = !!describeWorkplace(view).rules?.usePhysicalMentalConditions;
  if (!hasWorkModes) {
    return layoutMode === 'flanking' ? <ClassicWing {...view} /> : <ClassicPanel {...view} />;
  }
  switch (layoutMode) {
    case 'popup': return <WorkConsolePopup {...view} selectedMode={selectedMode} onSelectMode={onSelectMode} />;
    case 'flanking': return <ShiftModeWings {...view} />;
    default: return <ShiftModeGrid {...view} />;
  }
}

function ClassicWing(view: WorkViewProps) {
  const { anchor } = useWingAnchor(view.modalRef);
  return createPortal(
    <WorkWing side="left" anchor={anchor}>
      <div style={{ ...wingHeaderStyle, alignItems: 'center', justifyContent: 'space-between' }}>
        <WageHeading wage={view.player.currentWage || view.job.baseWage} />
      </div>
      <ClassicShiftCard {...view} isNarrow />
    </WorkWing>,
    document.body
  );
}

function ClassicPanel(view: WorkViewProps) {
  const { t } = useTranslation();
  const { player, job, onClose } = view;
  const { shiftHours, isHelpful } = describeWorkplace(view);
  return (
    <div className="work-cards-container" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#fff' }}>
            💼 {t(`job.${job.id}`, { defaultValue: job.title })}
          </h3>
          <span style={{ fontSize: '0.85rem', color: 'var(--accent-cyan, #00e5ff)', fontWeight: 'bold' }}>
            {formatWage(player.currentWage || job.baseWage, isHelpful ? formatHours(shiftHours) : undefined, t)}
          </span>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '6px',
              color: '#ddd',
              padding: '4px 8px',
              cursor: 'pointer',
              fontSize: '0.78rem',
              fontWeight: 'bold'
            }}
          >
            ✕ {t('common.close', { defaultValue: 'Close' })}
          </button>
        )}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: '6px' }}>
        <ClassicShiftCard {...view} isNarrow={false} />
      </div>
    </div>
  );
}
