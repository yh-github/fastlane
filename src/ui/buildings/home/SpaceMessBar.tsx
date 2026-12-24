import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameRules } from '../../../engine/gameState';
import { MessIcon } from '../../icons/MessIcon';
import { type SpaceStatus, translateMessLevel } from './homeStatus';

interface SpaceMessBarProps {
  space: SpaceStatus;
  rules?: GameRules;
  onShowDetails: () => void;
  /** `apartment` stays in view above the furnished apartment; `basic` scrolls with the plain home panel. */
  variant: 'apartment' | 'basic';
}

const FRAME: Record<SpaceMessBarProps['variant'], { opacity: number; style: CSSProperties; layout: CSSProperties }> = {
  apartment: {
    opacity: 0.95,
    style: { marginBottom: '8px', padding: '4px 8px' },
    layout: { flexShrink: 0, position: 'sticky', top: 0, zIndex: 20 },
  },
  basic: { opacity: 0.85, style: { marginBottom: '4px', padding: '6px 10px' }, layout: {} },
};

function Track({ height, opacity, children }: { height: string; opacity: number; children: ReactNode }) {
  return (
    <div style={{
      width: '100%',
      height,
      backgroundColor: `rgba(255,255,255,${opacity})`,
      borderRadius: '6px',
      overflow: 'hidden',
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 8px'
    }}>
      {children}
    </div>
  );
}

/** A coloured part of the bar, growing from one of its ends. */
function Fill({ from, percent, style }: { from: 'left' | 'right'; percent: number; style: CSSProperties }) {
  return (
    <div style={{ position: 'absolute', [from]: 0, top: 0, bottom: 0, width: `${percent}%`, transition: 'width 0.3s ease', ...style }} />
  );
}

function Label({ style, children }: { style?: CSSProperties; children: ReactNode }) {
  return (
    <span style={{ position: 'relative', zIndex: 5, fontWeight: 'bold', fontSize: '0.78rem', color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,0.9)', ...style }}>
      {children}
    </span>
  );
}

function FreeSpace({ space, variant }: Pick<SpaceMessBarProps, 'space' | 'variant'>) {
  const { t } = useTranslation();
  const full = t('homeSpace.full', { defaultValue: 'FULL' });
  const free = t('homeSpace.free', { space: space.free, defaultValue: `${space.free} free` });
  if (variant === 'basic') {
    return (
      <Label style={{ color: space.isOvercrowded ? '#ff6b6b' : '#fff' }}>
        {space.isOvercrowded
          ? `⚠️ ${t('homeSpace.overcrowded', { defaultValue: 'OVERCROWDED' })} (+${space.overflow})`
          : space.free === 0 ? full : free}
      </Label>
    );
  }
  return (
    <Label style={{ textAlign: 'center' }}>
      {space.isOvercrowded ? (
        <span style={{ color: '#fff', background: '#e74c3c', padding: '1px 5px', borderRadius: '3px' }}>
          ⚠️ +{space.overflow}
        </span>
      ) : space.free === 0 ? (
        <span style={{ color: '#f39c12' }}>{full}</span>
      ) : (
        <span style={{ color: '#2ecc71' }}>{free}</span>
      )}
    </Label>
  );
}

/** The amount of mess. The apartment view draws its own mess icon, and adds only the pests. */
function MessAmount({ space, variant, basicText, text }: Pick<SpaceMessBarProps, 'space' | 'variant'> & { basicText: string; text: string }) {
  const { icon } = space.messLevel;
  if (variant === 'basic') return <Label>{icon} {basicText}</Label>;
  return (
    <Label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
      {icon.includes('🪰') && <span>{icon} </span>}
      <MessIcon size="1.15em" />
      <span>{text}</span>
    </Label>
  );
}

/** How full the home is: durables from one side, mess from the other. Click for the full breakdown. */
export function SpaceMessBar({ space, rules, onShowDetails, variant }: SpaceMessBarProps) {
  const { t } = useTranslation();
  if (!rules?.trackMess && !rules?.spaceCapping) return null;

  const { mess, messLevel, isOvercrowded } = space;
  const frame = FRAME[variant];
  const messLabel = translateMessLevel(messLevel, t);
  const messWithLabel = `${mess} (${messLabel})`;
  return (
    <div
      id="home-mess-bar"
      className="mess-visual-card"
      data-testid="compact-mess-bar"
      onClick={onShowDetails}
      style={{
        ...frame.style,
        background: `linear-gradient(135deg, rgba(20,20,35,${frame.opacity}) 0%, rgba(35,35,55,${frame.opacity}) 100%)`,
        borderRadius: variant === 'apartment' ? '8px' : '6px',
        border: isOvercrowded ? '1px solid #e74c3c' : `1px solid ${messLevel.color}`,
        boxShadow: isOvercrowded ? '0 0 10px rgba(231,76,60,0.4)' : `0 0 8px ${messLevel.color}22`,
        ...frame.layout,
        cursor: 'pointer'
      }}
      title={t('homeRelax.messClickDetails', { defaultValue: 'Click to view apartment space and mess breakdown' })}
    >
      {rules.spaceCapping ? (
        <Track height={variant === 'apartment' ? '22px' : '20px'} opacity={0.08}>
          <Fill
            from="left"
            percent={space.durablesShare}
            style={{ backgroundColor: variant === 'apartment' ? 'rgba(0, 229, 255, 0.45)' : '#00e5ff', zIndex: 1 }}
          />
          <Fill
            from="right"
            percent={space.messShare}
            style={{
              background: isOvercrowded
                ? 'repeating-linear-gradient(45deg, #e74c3c, #e74c3c 6px, #f39c12 6px, #f39c12 12px)'
                : messLevel.color,
              boxShadow: isOvercrowded ? '0 0 8px rgba(231,76,60,0.8)' : undefined,
              zIndex: 2
            }}
          />
          <Label>🛋️ {t('common.spaceUnits', { space: space.durables, defaultValue: `${space.durables} space` })}</Label>
          <FreeSpace space={space} variant={variant} />
          <MessAmount space={space} variant={variant} basicText={messWithLabel} text={messWithLabel} />
        </Track>
      ) : (
        <Track height="20px" opacity={0.1}>
          <Fill
            from="left"
            percent={space.messPercent}
            style={{ backgroundColor: messLevel.color, transition: 'width 0.5s ease-in-out, background-color 0.5s ease', zIndex: 1 }}
          />
          <MessAmount space={space} variant={variant} basicText={`${t('homeSpace.mess', { defaultValue: 'Mess:' })} ${mess}`} text={`${mess}`} />
          <Label>{messLabel}</Label>
        </Track>
      )}
    </div>
  );
}
