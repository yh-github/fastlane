import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MessIcon } from '../../icons/MessIcon';
import { translateMessLevel, type SpaceStatus } from './homeStatus';

function Row({ label, labelColor = '#94a3b8', valueColor, style, children }: {
  label: string;
  labelColor?: string;
  valueColor?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', ...style }}>
      <span style={{ color: labelColor }}>{label}</span>
      <span style={{ fontWeight: 'bold', ...(valueColor ? { color: valueColor } : {}) }}>{children}</span>
    </div>
  );
}

interface MessDetailsPopupProps {
  housingName: string;
  space: SpaceStatus;
  showTotalUsed?: boolean;
  onClose: () => void;
}

/** Where the home's space goes, and what the mess does to the player. */
export function MessDetailsPopup({ housingName, space, showTotalUsed, onClose }: MessDetailsPopupProps) {
  const { t } = useTranslation();
  const { messLevel } = space;
  const spaceUnits = (units: number) => t('common.spaceUnits', { space: units, defaultValue: `${units} space` });
  const closeLabel = t('buildingModal.close', { defaultValue: 'Close' });
  return (
    <div
      data-testid="mess-details-popup"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        zIndex: 100,
        borderRadius: '12px',
        backdropFilter: 'blur(3px)'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: 'linear-gradient(145deg, #131b2e 0%, #1e293b 100%)',
          border: '2px solid #38bdf8',
          boxShadow: '0 16px 36px rgba(0, 0, 0, 0.85), 0 0 24px rgba(56, 189, 248, 0.25)',
          borderRadius: '14px',
          padding: '20px 22px',
          maxWidth: '380px',
          width: '92%',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          position: 'relative'
        }}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '10px',
            right: '12px',
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            fontSize: '18px',
            cursor: 'pointer',
            padding: '4px 8px',
            lineHeight: 1
          }}
          aria-label={closeLabel}
        >
          ✕
        </button>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '6px' }}>
          <MessIcon size={44} />
        </div>
        <h3 style={{ margin: '0 0 10px', color: 'var(--accent-cyan, #00e5ff)', fontSize: '1.2rem', fontWeight: 800 }}>
          {t('homeRelax.messDetailsTitle', { defaultValue: 'Apartment Space & Mess Breakdown' })}
        </h3>
        <div style={{
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '8px',
          padding: '12px 16px',
          marginBottom: '16px',
          maxWidth: '340px',
          width: '100%',
          fontSize: '0.85rem',
          textAlign: 'start',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}>
          <Row label={t('homeSpace.apartment', { defaultValue: 'Apartment:' })} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '4px' }}>
            {housingName}
          </Row>
          <Row label={t('homeSpace.capacity', { defaultValue: 'Capacity:' })}>{spaceUnits(space.capacity)}</Row>
          {showTotalUsed && <Row label={t('homeSpace.used', { defaultValue: 'Total Used:' })}>{space.used} / {space.capacity}</Row>}
          <Row label={t('homeSpace.durables', { defaultValue: 'Durables Space:' })} labelColor="#00e5ff" valueColor="#00e5ff">{spaceUnits(space.durables)}</Row>
          <Row label={t('homeSpace.currentMess', { defaultValue: 'Current Mess:' })} labelColor={messLevel.color} valueColor={messLevel.color}>
            {spaceUnits(space.mess)} ({translateMessLevel(messLevel, t)})
          </Row>
          <Row label={t('homeSpace.freeSpace', { defaultValue: 'Free Space:' })} valueColor={space.isOvercrowded ? '#e74c3c' : '#2ecc71'}>
            {space.isOvercrowded
              ? `⚠️ ${t('homeSpace.overcrowded', { defaultValue: 'OVERCROWDED' })} (+${space.overflow})`
              : spaceUnits(space.free)}
          </Row>
          <Row label={t('homeSpace.maxMess', { defaultValue: 'Max Mess Allowed:' })}>{space.maxMess}</Row>
          <div style={{ color: '#cbd5e1', fontSize: '0.78rem', fontStyle: 'italic', marginTop: '4px', borderTop: '1px solid rgba(255, 255, 255, 0.1)', paddingTop: '4px' }}>
            {t('homeSpace.messNote', { defaultValue: 'Mess reduces your relaxation rate and penalizes social visits if it exceeds 25. Clean DIY or hire a cleaning service.' })}
          </div>
        </div>
        <button
          type="button"
          className="action-panel__btn"
          data-testid="btn-close-mess-popup"
          onClick={onClose}
          style={{
            backgroundColor: 'var(--accent-cyan, #00e5ff)',
            color: '#000',
            padding: '6px 20px',
            fontWeight: 'bold',
            borderRadius: '6px',
            border: 'none',
            cursor: 'pointer'
          }}
        >
          {closeLabel}
        </button>
      </div>
    </div>
  );
}
