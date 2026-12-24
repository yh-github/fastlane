import type { CSSProperties, MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { OptionDetails } from './dilemmaOption';

interface CarouselTabsProps {
  options: OptionDetails[];
  selected: number;
  isArmed: boolean;
  onSelect: (index: number) => void;
}

/** Tabs for screens too narrow to show the choices side by side. */
export function CarouselTabs({ options, selected, isArmed, onSelect }: CarouselTabsProps) {
  const { t } = useTranslation();
  const step = (delta: number) => onSelect((selected + delta + options.length) % options.length);
  return (
    <div className="appraisal-carousel-indicator" role="tablist" aria-label={t('appraisalDilemma.optionTabs', { defaultValue: 'Appraisal options selector' })}>
      <StepButton label="‹" title={t('appraisalDilemma.previousOption', { defaultValue: 'Previous option' })} isArmed={isArmed} onClick={() => step(-1)} />
      {options.map((details, index) => {
        const isSelected = selected === index;
        return (
          <button
            key={index}
            data-testid={`appraisal-pill-${index}`}
            role="tab"
            disabled={!isArmed}
            aria-selected={isSelected}
            className={`appraisal-carousel-indicator__btn ${isSelected ? 'appraisal-carousel-indicator__btn--active' : ''}`}
            onClick={() => onSelect(index)}
            style={{ pointerEvents: isArmed ? 'auto' : 'none', opacity: isArmed ? 1 : 0.65 }}
          >
            <span>{details.icon}</span>
            <span>{index + 1}. {details.shortTag}</span>
          </button>
        );
      })}
      <StepButton label="›" title={t('appraisalDilemma.nextOption', { defaultValue: 'Next option' })} isArmed={isArmed} onClick={() => step(1)} />
    </div>
  );
}

function StepButton({ label, title, isArmed, onClick }: { label: string; title: string; isArmed: boolean; onClick: () => void }) {
  const style: CSSProperties = {
    background: 'rgba(255,255,255,0.08)',
    border: '1px solid rgba(255,255,255,0.2)',
    borderRadius: '50%',
    width: '24px',
    height: '24px',
    color: isArmed ? '#fff' : '#64748b',
    fontSize: '11px',
    fontWeight: 'bold',
    cursor: isArmed ? 'pointer' : 'default',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    pointerEvents: isArmed ? 'auto' : 'none'
  };
  const handleClick = (e: MouseEvent) => {
    e.stopPropagation();
    onClick();
  };
  return <button type="button" disabled={!isArmed} onClick={handleClick} style={style} title={title}>{label}</button>;
}

/** Confirms the choice that the carousel is showing. */
export function CarouselConfirmBar({ title, details, isArmed, onConfirm }: {
  title: string;
  details: OptionDetails;
  isArmed: boolean;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const { borderColor, rewardText } = details;
  return (
    <div className="appraisal-confirm-bar" style={{ opacity: isArmed ? 1 : 0.8, transition: 'opacity 0.2s ease' }}>
      <div style={{ minWidth: 0, flex: 1, textAlign: 'start' }}>
        <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
          {t('appraisalDilemma.chosenOptionPrompt', { defaultValue: 'Selected Option:' })}
        </div>
        <div style={{ fontSize: '0.84rem', fontWeight: 'bold', color: '#fff', lineHeight: 1.25 }}>
          {title}
        </div>
      </div>
      <button
        data-testid="btn-confirm-appraisal-choice"
        disabled={!isArmed}
        onClick={onConfirm}
        style={{
          background: isArmed ? borderColor : '#475569',
          color: isArmed ? '#000' : '#cbd5e1',
          fontWeight: 'bold',
          fontSize: '0.86rem',
          padding: '8px 16px',
          borderRadius: '6px',
          border: 'none',
          cursor: isArmed ? 'pointer' : 'not-allowed',
          boxShadow: isArmed ? `0 0 10px ${borderColor}` : 'none',
          whiteSpace: 'nowrap',
          flexShrink: 0,
          minHeight: '38px',
          opacity: isArmed ? 1 : 0.65,
          transition: 'all 0.2s ease',
          pointerEvents: isArmed ? 'auto' : 'none'
        }}
      >
        {isArmed
          ? `${t('appraisalDilemma.acceptAction', { defaultValue: 'Confirm' })} (${rewardText})`
          : t('appraisalDilemma.armingPrompt', { defaultValue: 'Reviewing...' })}
      </button>
    </div>
  );
}
