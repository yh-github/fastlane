import { useTranslation } from 'react-i18next';
import type { JobDef } from '../../../engine/dataLoader';
import type { PlayerState } from '../../../engine/gameState';
import type { WorkShiftOption } from '../../../engine/jobEngine';
import { calcTakeHomePay, getWorkModeMeta } from './workShift';

interface WorkModeOptionProps {
  mode: WorkShiftOption;
  job: JobDef;
  player: PlayerState;
  isSelected: boolean;
  onSelect: () => void;
  onLocked: () => void;
  onHelp: () => void;
}

/** One choice in the work console's row of modes. */
export function WorkModeOption({ mode, job, player, isSelected, onSelect, onLocked, onHelp }: WorkModeOptionProps) {
  const { t } = useTranslation();
  const meta = getWorkModeMeta(mode.id, job, t);

  return (
    <div
      onClick={mode.disabled ? onLocked : onSelect}
      data-testid={`work-mode-option-${mode.id}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '32px',
        maxHeight: '32px',
        minHeight: '32px',
        padding: '2px 4px',
        borderRadius: '5px',
        boxSizing: 'border-box',
        background: isSelected ? 'rgba(16, 185, 129, 0.16)' : 'rgba(255, 255, 255, 0.03)',
        border: isSelected ? `1.5px solid ${meta.themeColor}` : '1px solid rgba(255, 255, 255, 0.10)',
        boxShadow: isSelected ? `0 0 6px ${meta.glowColor}` : 'none',
        cursor: mode.disabled ? 'not-allowed' : 'pointer',
        opacity: mode.disabled ? 0.6 : 1,
        position: 'relative',
        userSelect: 'none',
        transition: 'background 0.12s ease, border-color 0.12s ease'
      }}
    >
      {/* Invisible, for keyboards and screen readers */}
      <input
        type="radio"
        name="work_mode_selection"
        id={`radio-work-${mode.id}`}
        value={mode.id}
        checked={isSelected}
        onChange={() => !mode.disabled && onSelect()}
        disabled={mode.disabled}
        data-testid={`radio-work-mode-${mode.id}`}
        style={{ position: 'absolute', opacity: 0.01, width: '1px', height: '1px', pointerEvents: 'none', margin: 0 }}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: '3px', pointerEvents: 'none' }}>
        <span style={{ fontSize: '0.80rem', flexShrink: 0 }}>{mode.disabled ? '🔒' : meta.icon}</span>
        <span style={{
          fontSize: '0.68rem',
          fontWeight: isSelected ? 'bold' : 'normal',
          color: isSelected ? '#fff' : '#cbd5e1',
          whiteSpace: 'nowrap'
        }}>
          {meta.shortName}
        </span>
      </div>

      <span style={{
        fontSize: '0.62rem',
        fontWeight: 'bold',
        color: isSelected ? meta.themeColor : (mode.wage > 0 ? '#34d399' : '#94a3b8'),
        lineHeight: '1',
        pointerEvents: 'none'
      }}>
        {mode.wage > 0 ? `+$${calcTakeHomePay(player, mode.wage)}` : '$0'}
      </span>

      <button
        type="button"
        data-testid={`help-btn-${mode.id}`}
        data-no-drag
        onClick={(e) => {
          e.stopPropagation();
          onHelp();
        }}
        title={t('workStation.helpTooltip', { defaultValue: 'View strategy, lore & mechanics' })}
        style={{
          position: 'absolute',
          top: '1px',
          right: '2px',
          background: 'none',
          border: 'none',
          color: '#64748b',
          fontSize: '0.58rem',
          cursor: 'pointer',
          padding: '0 1px',
          lineHeight: '1',
          zIndex: 2
        }}
      >
        ℹ️
      </button>
    </div>
  );
}
