import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { StatModification } from '../engine/gameState';
import type { ViewRules } from '../hooks/useDisplaySettings';
import { translateEngineText } from '../locales/engineText';
import { StatModifierPills } from './StatModifierPills';
import { AuthenticStreetRobberyModal } from './authentic/AuthenticStreetRobberyModal';

interface StreetRobberyModalProps {
  lostAmount: number;
  location: string;
  onClose: () => void;
  modifications?: StatModification[];
  isHelpfulUI?: boolean;
  rules?: ViewRules;
  armDelayMs?: number;
}

export function StreetRobberyModal(props: StreetRobberyModalProps) {
  if (props.rules?.guiStyle === 'authentic') {
    return <AuthenticStreetRobberyModal location={props.location} onClose={props.onClose} />;
  }
  return <GeneratedStreetRobberyModal {...props} />;
}

function GeneratedStreetRobberyModal({
  lostAmount,
  location,
  onClose,
  modifications,
  isHelpfulUI = true,
  rules: _rules,
  armDelayMs,
}: StreetRobberyModalProps) {
  const { t } = useTranslation();
  
  const effectiveArmDelay = armDelayMs !== undefined
    ? armDelayMs
    : ((typeof process !== 'undefined' && process.env.NODE_ENV === 'test') ? 0 : 350);

  const [isArmed, setIsArmed] = useState<boolean>(() => effectiveArmDelay <= 0);

  useEffect(() => {
    if (effectiveArmDelay <= 0) {
      setIsArmed(true);
      return;
    }
    setIsArmed(false);
    const timer = setTimeout(() => setIsArmed(true), effectiveArmDelay);
    return () => clearTimeout(timer);
  }, [effectiveArmDelay]);

  const locationName = t(`building.${location}`, { defaultValue: translateEngineText(t, location) });

  const effectiveModifications: StatModification[] = modifications && modifications.length > 0
    ? modifications
    : [{ stat: 'money', diff: -lostAmount }];

  return (
    <div 
      className="building-modal-overlay" 
      onClick={e => e.stopPropagation()}
      style={{
        position: 'absolute', top: 0, insetInlineStart: 0, insetInlineEnd: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 1000,
        display: 'flex', justifyContent: 'center', alignItems: 'center'
      }}
    >
      <div 
        className="building-modal-content notice-card"
        onClick={e => e.stopPropagation()}
        style={{
        background: 'linear-gradient(135deg, #2c3e50 0%, #1a252f 100%)',
        padding: '24px',
        borderRadius: '12px',
        width: '420px',
        maxWidth: '90%',
        color: '#fff',
        border: '3px solid #e74c3c',
        boxShadow: '0 0 20px rgba(231, 76, 60, 0.4)',
        textAlign: 'center',
        animation: 'popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards'
      }}>
        <div className="notice-card__icon" style={{ fontSize: '3em', marginBottom: '10px' }}>🏃💨 👤</div>
        <h2 style={{ marginTop: 0, color: '#e74c3c', textTransform: 'uppercase', letterSpacing: '1px' }}>
          ⚠️ {t('robbery.title', { defaultValue: 'Street Robbery!' })}
        </h2>
        <p style={{ fontSize: '1.1em', lineHeight: '1.5', margin: '20px 0' }}>
          {t('robbery.before', { defaultValue: 'As you walked out of the' })} <strong>{locationName}</strong>{t('robbery.after', { defaultValue: ', a thief jumped out of the shadows, cornered you, and stole all your cash!' })}
        </p>
        <div style={{
          background: 'rgba(231, 76, 60, 0.15)',
          padding: '12px',
          borderRadius: '8px',
          border: '1px solid rgba(231, 76, 60, 0.3)',
          marginBottom: '16px',
          fontWeight: 'bold',
          fontSize: '1.2em',
          color: '#ff7675',
          direction: 'ltr',
          unicodeBidi: 'isolate'
        }}>
          {t('robbery.loss', { defaultValue: 'Loss:' })} -${lostAmount}
        </div>
        <div style={{ marginBottom: '20px' }}>
          <StatModifierPills modifications={effectiveModifications} isHelpfulUI={isHelpfulUI} />
        </div>
        <button 
          data-testid="street-robbery-ok-btn"
          disabled={!isArmed}
          onClick={() => {
            if (!isArmed) return;
            onClose();
          }}
          style={{
            backgroundColor: isArmed ? '#e74c3c' : '#475569',
            color: isArmed ? '#fff' : '#cbd5e1',
            border: 'none',
            padding: '12px 24px',
            borderRadius: '6px',
            fontSize: '1em',
            fontWeight: 'bold',
            cursor: isArmed ? 'pointer' : 'not-allowed',
            boxShadow: isArmed ? '0 4px 6px rgba(0,0,0,0.2)' : 'none',
            transition: 'all 0.2s',
            opacity: isArmed ? 1 : 0.65,
            pointerEvents: isArmed ? 'auto' : 'none'
          }}
          onMouseOver={(e) => {
            if (isArmed) e.currentTarget.style.backgroundColor = '#c0392b';
          }}
          onMouseOut={(e) => {
            if (isArmed) e.currentTarget.style.backgroundColor = '#e74c3c';
          }}
        >
          {t('common.ok', { defaultValue: 'OK' })}
        </button>
      </div>
    </div>
  );
}
