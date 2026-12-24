/**
 * AuthenticWindow.tsx — The parts every original window is made of.
 *
 * Positions are original pixels inside the 183x112 window, as in the scripts.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SIERRA_TEXT, listStyle, type ListColors } from './sierraStyle';

export const AUTHENTIC_ASSETS = '/assets/authentic';

interface AuthenticWindowProps {
  testId: string;
  children: ReactNode;
}

/** A window in the middle of the board, scaled along with it. */
export function AuthenticWindow({ testId, children }: AuthenticWindowProps) {
  return (
    <div
      data-testid={testId}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        imageRendering: 'pixelated',
        userSelect: 'none',
        overflow: 'visible',
        backgroundColor: '#000000',
      }}
    >
      <div
        dir="ltr"
        className="sierra-window"
        style={{
          width: '183px',
          height: '112px',
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%) scale(calc(var(--board-scale, 1) * 3.75))',
          transformOrigin: 'center center',
          imageRendering: 'pixelated',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** A window over the courtyard, where the buildings open too. A click beside it closes it. */
export function CourtyardWindow({ testId, onClose, children }: AuthenticWindowProps & { onClose: () => void }) {
  return (
    <div
      style={{ position: 'absolute', inset: 0, zIndex: 100 }}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="building-modal building-modal--authentic building-modal--authentic-replica building-modal--curved" data-testid={testId}>
        <AuthenticWindow testId={`${testId}-window`}>{children}</AuthenticWindow>
      </div>
    </div>
  );
}

interface AuthenticOverlayProps extends AuthenticWindowProps {
  /** Size of the stage in original pixels: one window unless told otherwise. */
  width?: number;
  height?: number;
  backgroundColor?: string;
  onClick?: () => void;
}

const LARGEST_SCALE = 4.5;
const SCREEN_MARGIN = 32;

/** A stage as large as fits the screen, for what is shown outside or on top of the board. */
export function AuthenticOverlay({
  testId, width = 183, height = 112, backgroundColor = 'rgba(0, 0, 0, 0.85)', onClick, children
}: AuthenticOverlayProps) {
  const fit = () => Math.max(1, Math.min(
    (window.innerWidth - SCREEN_MARGIN) / width, (window.innerHeight - SCREEN_MARGIN) / height, LARGEST_SCALE
  ));
  const [scale, setScale] = useState(fit);
  useEffect(() => {
    const handleResize = () => setScale(fit());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  });

  return (
    <div
      data-testid={testId}
      onClick={onClick}
      style={{ position: 'fixed', inset: 0, zIndex: 1100, backgroundColor, overflow: 'hidden', userSelect: 'none' }}
    >
      <div
        dir="ltr"
        className="sierra-window"
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: `${width}px`,
          height: `${height}px`,
          transform: `translate(-50%, -50%) scale(${scale})`,
          imageRendering: 'pixelated',
        }}
      >
        {children}
      </div>
    </div>
  );
}

interface AuthenticTextProps {
  font: keyof typeof SIERRA_TEXT;
  /** The text is centred on this column. */
  center: number;
  top: number;
  color?: string;
  testId?: string;
  children: ReactNode;
}

/** One centred line, as the scripts write on notices. */
export function AuthenticText({ font, center, top, color = '#000', testId, children }: AuthenticTextProps) {
  return (
    <div
      data-testid={testId}
      style={{
        ...SIERRA_TEXT[font],
        position: 'absolute',
        left: `${center}px`,
        top: `${top}px`,
        transform: 'translateX(-50%)',
        color,
        whiteSpace: 'pre',
        zIndex: 5,
      }}
    >
      {children}
    </div>
  );
}

interface SpriteProps {
  src: string;
  left: number;
  top: number;
  width: number;
  height: number;
  alt?: string;
  testId?: string;
  zIndex?: number;
}

export function Sprite({ src, left, top, width, height, alt = '', testId, zIndex }: SpriteProps) {
  return (
    <img
      data-testid={testId}
      src={`${AUTHENTIC_ASSETS}/${src}`}
      alt={alt}
      style={{
        position: 'absolute',
        left: `${left}px`,
        top: `${top}px`,
        width: `${width}px`,
        height: `${height}px`,
        display: 'block',
        imageRendering: 'pixelated',
        pointerEvents: 'none',
        zIndex,
      }}
    />
  );
}

/** Width of each button picture. All are 9 pixels high. */
const BUTTON_WIDTHS = {
  exit: 32, work: 32, done: 32, relax: 32, buy: 32, sell: 32, pawn: 32,
  select: 34, next: 32, help: 16, enroll: 40, play: 32, retire: 32,
};

interface AuthenticButtonProps {
  name: keyof typeof BUTTON_WIDTHS;
  left: number;
  /** Most buttons hang over the bottom edge of the window. */
  top?: number;
  onClick: () => void;
  label: string;
  title?: string;
  testId: string;
}

export function AuthenticButton({ name, left, top = 108, onClick, label, title = label, testId }: AuthenticButtonProps) {
  const size = { width: `${BUTTON_WIDTHS[name]}px`, height: '9px' };
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      aria-label={label}
      title={title}
      style={{
        position: 'absolute',
        left: `${left}px`,
        top: `${top}px`,
        ...size,
        padding: 0,
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
        zIndex: 10,
      }}
    >
      <img src={`${AUTHENTIC_ASSETS}/buttons/${name}.png`} alt="" style={{ ...size, display: 'block', imageRendering: 'pixelated' }} />
    </button>
  );
}

export interface SpeechChoice {
  label: string;
  testId: string;
  onClick: () => void;
}

/** How far down a speaker's picture the pointer of the bubble goes. */
const MOUTH_HEIGHT = 30;

interface AuthenticSpeechBubbleProps {
  testId: string;
  /** Answers to pick from, when the speaker asks something. */
  choices?: SpeechChoice[];
  /** Which side of the window the speaker is on. */
  speaker: 'left' | 'right';
  /** Where the picture of the speaker starts. */
  speakerTop?: number;
  /** For texts too long to fit beside the speaker. */
  isWide?: boolean;
  onClick?: () => void;
  children: ReactNode;
}

export function AuthenticSpeechBubble({
  testId, choices, speaker, speakerTop = 0, isWide = false, onClick, children
}: AuthenticSpeechBubbleProps) {
  const isRight = speaker === 'right';
  // Long texts still have to fit next to a speaker who sits low
  const bubbleTop = 4 + Math.floor(speakerTop / 2);
  const tailTop = MOUTH_HEIGHT + speakerTop - bubbleTop;
  const tail = (size: number, color: string): CSSProperties => ({
    position: 'absolute',
    width: 0,
    height: 0,
    borderTop: `${size}px solid transparent`,
    borderBottom: `${size}px solid transparent`,
    [isRight ? 'borderLeft' : 'borderRight']: `${size * 2}px solid ${color}`,
  });
  return (
    <div
      data-testid={testId}
      onClick={onClick}
      style={{
        position: 'absolute',
        [isRight ? 'left' : 'right']: '4px',
        top: `${bubbleTop}px`,
        width: isWide ? '150px' : '107px',
        minHeight: `${tailTop + 12}px`,
        boxSizing: 'border-box',
        padding: '2px 4px',
        border: '1px solid #000',
        backgroundColor: '#ffffff',
        color: '#000',
        ...SIERRA_TEXT.dialog,
        lineHeight: '10px',
        whiteSpace: 'pre-wrap',
        overflowWrap: 'break-word',
        cursor: onClick ? 'pointer' : 'default',
        zIndex: 15,
      }}
    >
      <div
        data-testid={`speech-tail-${speaker}`}
        style={{ ...tail(4, '#000'), [isRight ? 'right' : 'left']: '-8px', top: `${tailTop}px` }}
      >
        <div style={{ ...tail(3, '#fff'), [isRight ? 'right' : 'left']: '2px', top: '-3px' }} />
      </div>
      {children}
      {choices && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', margin: '3px 0 1px' }}>
          {choices.map(choice => (
            <button
              key={choice.testId}
              type="button"
              data-testid={choice.testId}
              onClick={choice.onClick}
              style={{
                ...SIERRA_TEXT.dialog,
                padding: '0 3px',
                border: '1px solid #000',
                whiteSpace: 'nowrap',
                background: '#fff',
                color: '#000',
                cursor: 'pointer',
              }}
            >
              {choice.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface AuthenticMessageProps {
  testId: string;
  onClick?: () => void;
  children: ReactNode;
}

/** A message box in the middle, for places where nobody is there to say it. */
export function AuthenticMessage({ testId, onClick, children }: AuthenticMessageProps) {
  return (
    <div
      data-testid={testId}
      onClick={onClick}
      style={{
        ...SIERRA_TEXT.dialog,
        position: 'absolute',
        left: '25px',
        top: '35px',
        width: '133px',
        padding: '4px 6px',
        boxSizing: 'border-box',
        border: '1px solid #000',
        backgroundColor: '#fff',
        color: '#000',
        textAlign: 'center',
        whiteSpace: 'pre-line',
        cursor: 'pointer',
        zIndex: 15,
      }}
    >
      {children}
    </div>
  );
}

interface AuthenticListLineProps {
  testId: string;
  left: number;
  top: number;
  label: string;
  /** Shown at the right end, after a row of dots. */
  price?: string;
  /** Needed with a price: how wide the whole line is. */
  width?: number;
  /** What runs up to the price. */
  leader?: 'dots' | 'space';
  colors: ListColors;
  onClick: () => void;
  title?: string;
}

/** One line of a price list or menu. */
export function AuthenticListLine({
  testId, left, top, label, price, width, leader = 'dots', colors, onClick, title = label
}: AuthenticListLineProps) {
  const [isHovered, setIsHovered] = useState(false);
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title={title}
      style={{
        position: 'absolute',
        left: `${left}px`,
        top: `${top}px`,
        width: width === undefined ? undefined : `${width}px`,
        display: 'flex',
        padding: 0,
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
        zIndex: 5,
        ...listStyle(colors, isHovered),
      }}
    >
      <span>{label}</span>
      {price !== undefined && (
        <>
          <span aria-hidden="true" style={{ flex: '1 1 0', overflow: 'hidden', textAlign: 'start' }}>
            {leader === 'dots' ? '.'.repeat(40) : ' '}
          </span>
          <span>{price}</span>
        </>
      )}
    </button>
  );
}

/** Calls the latest `onKey` for every key pressed while the window is open. */
export function useAuthenticKeys(onKey: (event: KeyboardEvent) => void): void {
  const latest = useRef(onKey);
  useEffect(() => { latest.current = onKey; });
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => latest.current(event);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);
}
