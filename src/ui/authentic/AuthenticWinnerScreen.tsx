/** AuthenticWinnerScreen.tsx — The winner on a pedestal (script 234). */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlayerState } from '../../engine/gameState';
import { AUTHENTIC_ASSETS, AuthenticButton, AuthenticOverlay, AuthenticText, Sprite, useAuthenticKeys } from './AuthenticWindow';
import { SIERRA_TEXT } from './sierraStyle';

/** The window behind the winner has the colour of the character. */
const WINDOW_COLORS = ['#fff', '#c0d8f8', '#f8f0a0', '#d8c8e0', '#a0f8e0'];

/** Bottom centre of each star */
const STARS = [
  [129, 59], [119, 74], [114, 94], [119, 114], [124, 134],
  [186, 59], [196, 74], [201, 94], [196, 114], [191, 134],
];
const STAR_CELS = 5;

export interface Winner {
  name: string;
  characterIndex?: number;
  clothes?: PlayerState['inventory']['selectedClothes'];
}

interface AuthenticWinnerScreenProps {
  winner: Winner;
  turn: number;
  onPlayAgain: () => void;
  onExportReplay?: () => void;
}

export function AuthenticWinnerScreen({ winner, turn, onPlayAgain, onExportReplay }: AuthenticWinnerScreenProps) {
  const { t } = useTranslation();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick(current => current + 1), 150);
    return () => clearInterval(timer);
  }, []);

  useAuthenticKeys(event => {
    if (event.repeat || !['Enter', 'Escape'].includes(event.key)) return;
    event.preventDefault();
    onPlayAgain();
  });

  const character = winner.characterIndex ?? 0;

  return (
    <AuthenticOverlay testId="authentic-winner-screen" width={320} height={200} backgroundColor="#000">
      <div style={{
        position: 'absolute', left: '69px', top: '44px', width: '183px', height: '112px', boxSizing: 'border-box',
        border: '1px solid #281820', backgroundColor: WINDOW_COLORS[character] ?? WINDOW_COLORS[0],
      }} />
      <AuthenticText font="dialog" center={160} top={16} color="#fff">{`${winner.name} ${t('gameOver.hasWon')}`}</AuthenticText>
      <AuthenticText font="notice" center={160} top={30} color="#fff">{t('gameOver.totalTime', { turn })}</AuthenticText>
      {STARS.map(([x, y], i) => (
        <Sprite key={i} src={`winner/1_${(tick + i) % STAR_CELS}.png`} left={x - 3} top={y - 6} width={7} height={6} />
      ))}
      <Sprite src="winner/0_0.png" left={130} top={143} width={60} height={11} />
      <img
        data-testid="winner-figure"
        src={`${AUTHENTIC_ASSETS}/winner/figure_${character}_${winner.clothes ?? 'casual'}.png`}
        alt={winner.name}
        style={{ position: 'absolute', left: '160px', top: '54px', height: '95px', transform: 'translateX(-50%)' }}
      />
      <AuthenticText font="list" center={160} top={146}>WINNER</AuthenticText>
      <div className="sierra-jumping-jones"><div className="sierra-confetti" /></div>
      <AuthenticButton
        testId="btn-winner-play-again" name="play" left={144} top={166}
        onClick={onPlayAgain} label={t('gameOver.playAgain')}
      />
      {onExportReplay && (
        <button
          type="button"
          onClick={onExportReplay}
          style={{
            ...SIERRA_TEXT.list, position: 'absolute', left: '160px', top: '182px', transform: 'translateX(-50%)',
            color: '#a0c8f8', border: 'none', padding: '2px 4px', cursor: 'pointer', whiteSpace: 'nowrap',
          }}
        >
          Export Replay
        </button>
      )}
    </AuthenticOverlay>
  );
}
