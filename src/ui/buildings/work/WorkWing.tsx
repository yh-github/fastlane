import { useEffect, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { formatWage } from './workShift';

const WING_WIDTH = 124;
/** Ignore clicks this long after opening, so the click that opened the building cannot start a shift. */
const ARM_DELAY_MS = 200;

/** Follows the building window, and reports when the wings beside it accept clicks. */
export function useWingAnchor(modalRef?: RefObject<HTMLDivElement | null>) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [isArmed, setIsArmed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsArmed(true), ARM_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const updateAnchor = () => {
      if (modalRef?.current) setAnchor(modalRef.current.getBoundingClientRect());
    };
    updateAnchor();
    window.addEventListener('resize', updateAnchor);
    const interval = setInterval(updateAnchor, 250);
    return () => {
      window.removeEventListener('resize', updateAnchor);
      clearInterval(interval);
    };
  }, [modalRef]);

  return { anchor, isArmed };
}

function placeBeside(side: 'left' | 'right', anchor: DOMRect | null): CSSProperties {
  if (!anchor) return side === 'left' ? { left: '8px' } : { right: '8px' };
  return side === 'left'
    ? { right: `${Math.max(6, window.innerWidth - anchor.left + 6)}px`, left: 'auto' }
    : { left: `${Math.min(window.innerWidth - WING_WIDTH - 6, anchor.right + 6)}px`, right: 'auto' };
}

/** A column of cards on the board, beside the building window. */
export function WorkWing({ side, anchor, style, children }: {
  side: 'left' | 'right';
  anchor: DOMRect | null;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div
      className={`work-wing-${side} work-card-wing`}
      style={{
        position: 'fixed',
        top: anchor ? `${Math.max(8, Math.min(anchor.top, Math.max(8, window.innerHeight - 380)))}px` : '8px',
        maxHeight: 'calc(100vh - 16px)',
        width: `${WING_WIDTH}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        overflowY: 'auto',
        scrollbarWidth: 'thin',
        zIndex: 1000,
        boxSizing: 'border-box',
        ...style,
        ...placeBeside(side, anchor)
      }}
    >
      {children}
    </div>
  );
}

export const wingHeaderStyle: CSSProperties = {
  background: 'rgba(15, 23, 42, 0.95)',
  border: '1px solid rgba(56, 189, 248, 0.4)',
  borderRadius: '8px',
  padding: '4px 6px',
  display: 'flex',
  boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
  flexShrink: 0
};

export function WageHeading({ wage }: { wage: number }) {
  const { t } = useTranslation();
  return (
    <>
      <span style={{ fontSize: '0.70rem', fontWeight: 'bold', color: 'var(--accent-cyan)' }}>
        {t('shiftView.console', { defaultValue: '💼 Console' })}
      </span>
      <span style={{ fontSize: '0.68rem', color: '#a5f3fc', fontWeight: 'bold' }}>
        {formatWage(wage, undefined, t)}
      </span>
    </>
  );
}
