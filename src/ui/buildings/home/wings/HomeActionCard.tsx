import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** Colours of the small badge in a card's corner. */
export interface BadgeTone { background: string; color: string; border: string }

export const BLUE_BADGE: BadgeTone = { background: '#075985', color: '#bae6fd', border: '#0284c7' };
export const GREEN_BADGE: BadgeTone = { background: '#064e3b', color: '#6ee7b7', border: '#059669' };

interface HomeActionCardProps {
  testId: string;
  icon: string;
  title: string;
  badge: string;
  badgeTone: BadgeTone;
  badgeFontSize?: string;
  borderColor: string;
  /** The colour the card's background fades into. */
  shade: string;
  onHelp: () => void;
  children: ReactNode;
}

/** The frame every home action shares: title, badge, help button and content. */
export function HomeActionCard({
  testId, icon, title, badge, badgeTone, badgeFontSize = '0.66rem', borderColor, shade, onHelp, children
}: HomeActionCardProps) {
  const { t } = useTranslation();
  const helpLabel = t('common.help', { defaultValue: 'Help & Details' });
  return (
    <div
      data-testid={testId}
      style={{
        background: `linear-gradient(145deg, rgba(15, 23, 42, 0.96) 0%, ${shade} 100%)`,
        border: `1.5px solid ${borderColor}`,
        borderRadius: '10px',
        padding: '8px 10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.6)'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span style={{ fontSize: '1rem' }}>{icon}</span>
          <span style={{ fontWeight: 800, fontSize: '0.82rem', color: '#fff' }}>{title}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span style={{
            background: badgeTone.background,
            color: badgeTone.color,
            fontSize: badgeFontSize,
            fontWeight: 800,
            padding: '2px 5px',
            borderRadius: '4px',
            border: `1px solid ${badgeTone.border}`
          }}>
            {badge}
          </span>
          <button
            type="button"
            onClick={onHelp}
            title={helpLabel}
            aria-label={helpLabel}
            style={{
              background: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              color: '#cbd5e1',
              borderRadius: '50%',
              width: '18px',
              height: '18px',
              fontSize: '11px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0
            }}
          >
            ?
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

/** The dark box listing what an action costs and gives. */
export function CardStats({ lineHeight = 1.3, gap, children }: { lineHeight?: number; gap?: string; children: ReactNode }) {
  return (
    <div style={{
      background: 'rgba(0, 0, 0, 0.4)',
      borderRadius: '6px',
      padding: '5px 6px',
      fontSize: '0.70rem',
      lineHeight,
      ...(gap ? { display: 'flex', flexDirection: 'column', gap } : {})
    }}>
      {children}
    </div>
  );
}

/** One line of the stats box, with a value on each side. */
export function StatsRow({ style, children }: { style?: CSSProperties; children: ReactNode }) {
  return <div style={{ display: 'flex', justifyContent: 'space-between', ...style }}>{children}</div>;
}

/** Keeps a number and the icon after it on one line. */
export const INLINE_ICON: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: '2px' };

interface CardButtonProps {
  testId: string;
  actionTarget: string;
  label: string;
  onClick: () => void;
  /** Greys the button out. */
  isUnavailable: boolean;
  /** Clicking an unavailable button still runs the action, so that the game explains the refusal. */
  explainsRefusal?: boolean;
  title?: string;
  background: string;
  glow: string;
  color?: string;
}

export function CardButton({
  testId, actionTarget, label, onClick, isUnavailable, explainsRefusal, title, background, glow, color = '#fff'
}: CardButtonProps) {
  return (
    <button
      data-testid={testId}
      data-action-target={actionTarget}
      onClick={onClick}
      disabled={isUnavailable && !explainsRefusal}
      title={title}
      style={{
        padding: '6px 8px',
        borderRadius: '6px',
        border: 'none',
        background: isUnavailable ? '#374151' : background,
        color: isUnavailable ? '#9ca3af' : color,
        fontWeight: 800,
        fontSize: '0.78rem',
        cursor: isUnavailable ? 'not-allowed' : 'pointer',
        boxShadow: isUnavailable ? 'none' : `0 2px 6px ${glow}`,
        transition: 'all 0.15s ease'
      }}
    >
      {label}
    </button>
  );
}
