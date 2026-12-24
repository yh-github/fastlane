/** AuthenticStreetRobberyModal.tsx — Wild Willy runs across the board (script 114), and the newspaper reports it. */
import { useEffect, useMemo, useState } from 'react';
import { AuthenticNewspaperModal } from './AuthenticNewspaperModal';
import { AUTHENTIC_ASSETS, useAuthenticKeys } from './AuthenticWindow';

const RIGHT = 2;
const LEFT = 3;
const DOWN = 4;
const UP = 5;
const AIMS_RIGHT = 6;
const AIMS_LEFT = 7;
const RUN_CELS: Record<number, number> = { [RIGHT]: 8, [LEFT]: 8, [DOWN]: 6, [UP]: 6 };
/** Widths of the pictures; the feet are in the middle. */
const WIDTHS: Record<number, number> = { [RIGHT]: 24, [LEFT]: 24, [DOWN]: 14, [UP]: 14, [AIMS_RIGHT]: 19, [AIMS_LEFT]: 19 };
const HEIGHT = 25;

/** Runs to a place on the 320x200 board, or stands still if it is where he already is. */
interface Leg {
  loop: number;
  x: number;
  y: number;
}

const ROUTES: Record<'market' | 'bank', { start: [number, number]; legs: Leg[] }> = {
  market: {
    start: [31, 166],
    legs: [
      { loop: UP, x: 64, y: 141 },
      { loop: UP, x: 57, y: 110 },
      { loop: AIMS_LEFT, x: 57, y: 110 },
      { loop: LEFT, x: 17, y: 109 },
      { loop: UP, x: -10, y: 72 },
    ],
  },
  bank: {
    start: [17, 119],
    legs: [
      { loop: LEFT, x: 5, y: 125 },
      { loop: DOWN, x: 5, y: 152 },
      { loop: RIGHT, x: 10, y: 152 },
      { loop: AIMS_RIGHT, x: 10, y: 152 },
      { loop: DOWN, x: 0, y: 173 },
    ],
  },
};

const TICK_MS = 67;
const STEP = 3;
const HOLD_UP_TICKS = Math.round(3000 / TICK_MS);

interface Frame extends Leg {
  cel: number;
}

function filmRobbery({ start, legs }: (typeof ROUTES)['market']): Frame[] {
  const frames: Frame[] = [];
  let [x, y] = start;
  for (const leg of legs) {
    const isStanding = !(leg.loop in RUN_CELS);
    const ticks = isStanding ? HOLD_UP_TICKS : Math.ceil(Math.max(Math.abs(leg.x - x), Math.abs(leg.y - y)) / STEP);
    for (let tick = 1; tick <= ticks; tick++) {
      frames.push({
        loop: leg.loop,
        cel: isStanding ? 0 : tick % RUN_CELS[leg.loop],
        x: Math.round(x + ((leg.x - x) * tick) / ticks),
        y: Math.round(y + ((leg.y - y) * tick) / ticks),
      });
    }
    ({ x, y } = leg);
  }
  return frames;
}

/** Original pixels as a length on the board, which is drawn 3.75 times as large */
const onBoard = (pixels: number) => `(${pixels * 3.75}px * var(--board-scale, 1))`;

interface AuthenticStreetRobberyModalProps {
  location: string;
  onClose: () => void;
}

export function AuthenticStreetRobberyModal({ location, onClose }: AuthenticStreetRobberyModalProps) {
  const frames = useMemo(() => filmRobbery(ROUTES[location === 'bank' ? 'bank' : 'market']), [location]);
  const [index, setIndex] = useState(0);
  const frame = frames[index];
  const isRunning = frame !== undefined;

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => setIndex(current => current + 1), TICK_MS);
    return () => clearInterval(timer);
  }, [isRunning]);

  const skip = () => setIndex(frames.length);

  useAuthenticKeys(event => {
    if (!isRunning || !['Escape', 'Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    skip();
  });

  if (!frame) return <AuthenticNewspaperModal headline={{ key: 'newspaper.robbery' }} onClose={onClose} />;

  const width = WIDTHS[frame.loop];
  return (
    <div
      data-testid="authentic-street-robbery"
      onClick={skip}
      style={{ position: 'absolute', inset: 0, zIndex: 1000, overflow: 'hidden', userSelect: 'none' }}
    >
      <img
        data-testid="willy-sprite"
        src={`${AUTHENTIC_ASSETS}/willy/${frame.loop}_${frame.cel}.png`}
        alt="Wild Willy"
        style={{
          position: 'absolute',
          left: `calc(var(--board-x, calc(50% - 600px)) + ${onBoard(frame.x - Math.floor(width / 2))})`,
          top: `calc(var(--board-y, calc(50% - 400px)) + ${onBoard(frame.y - HEIGHT)})`,
          width: `calc${onBoard(width)}`,
          height: `calc${onBoard(HEIGHT)}`,
          objectFit: 'contain',
          objectPosition: 'bottom',
          imageRendering: 'pixelated',
        }}
      />
    </div>
  );
}
