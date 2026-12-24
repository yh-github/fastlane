/**
 * AuthenticSetupScreen.tsx — Setting up a game as in the original (scripts 235-237 and 239):
 * how many players, then a character and goals for each, then Jones if somebody plays alone.
 */
import { useState } from 'react';
import type { PlayerConfig } from '../../engine/gameState';
import { AUTHENTIC_ASSETS, AuthenticButton, AuthenticOverlay, Sprite } from './AuthenticWindow';
import { GoalDefinitions, GoalSliders, JONES_BADGE, type SierraGoals } from './GoalSliders';
import { makeJonesGoals } from './jonesGoals';
import { SIERRA_TEXT } from './sierraStyle';

type Step = 'count' | 'character' | 'goals' | 'invite jones' | 'difficulty' | 'jones goals';

const DEFAULT_GOALS: SierraGoals = { wealth: 50, happiness: 50, education: 50, career: 50 };

/** Characters 1 to 4 stand next to each other. Jones is character 0. */
const CHARACTERS = [
  { buttonLeft: 6, dimLeft: 1, dimWidth: 45 },
  { buttonLeft: 52, dimLeft: 47, dimWidth: 45 },
  { buttonLeft: 98, dimLeft: 93, dimWidth: 45 },
  { buttonLeft: 144, dimLeft: 139, dimWidth: 43 },
];
const COUNT_LEFTS = [20, 60, 100, 140];

/** How the goals of Jones differ from the player's */
const DIFFICULTIES = [
  { label: 'Take It Easy', handicap: 10, top: 57 },
  { label: 'Play Fair', handicap: 0, top: 74 },
  { label: 'Go For Broke', handicap: -10, top: 91 },
];

interface PictureButtonProps {
  testId: string;
  src: string;
  label: string;
  left: number;
  top: number;
  width: number;
  height: number;
  onClick: () => void;
}

function PictureButton({ testId, src, label, left, top, width, height, onClick }: PictureButtonProps) {
  const size = { width: `${width}px`, height: `${height}px` };
  return (
    <button
      type="button" data-testid={testId} aria-label={label} onClick={onClick}
      style={{ ...size, position: 'absolute', left: `${left}px`, top: `${top}px`, padding: 0, border: 'none', cursor: 'pointer', zIndex: 10 }}
    >
      <img src={`${AUTHENTIC_ASSETS}/${src}`} alt="" style={{ ...size, display: 'block', imageRendering: 'pixelated' }} />
    </button>
  );
}

interface AuthenticSetupScreenProps {
  onConfirm: (players: PlayerConfig[]) => void;
}

export function AuthenticSetupScreen({ onConfirm }: AuthenticSetupScreenProps) {
  const [step, setStep] = useState<Step>('count');
  const [count, setCount] = useState(1);
  const [players, setPlayers] = useState<PlayerConfig[]>([]);
  const [character, setCharacter] = useState(1);
  const [goals, setGoals] = useState(DEFAULT_GOALS);
  const [jonesGoals, setJonesGoals] = useState(DEFAULT_GOALS);
  const [isExplaining, setIsExplaining] = useState(false);

  const finishPlayer = () => {
    // The next player starts from these goals
    const all = [...players, { name: `Player ${players.length + 1}`, isAi: false, goals: { ...goals }, characterIndex: character }];
    setPlayers(all);
    if (all.length < count) setStep('character');
    else if (count === 1) setStep('invite jones');
    else onConfirm(all);
  };

  const chooseDifficulty = (handicap: number) => {
    setJonesGoals(makeJonesGoals(goals, handicap));
    setStep('jones goals');
  };

  const addJones = () =>
    onConfirm([...players, { name: 'Jones', isAi: true, goals: { ...jonesGoals }, characterIndex: 0 }]);

  const question = (text: string) => (
    <>
      <Sprite src="jones/0_0.png" left={0} top={0} width={183} height={112} />
      <div style={{ ...SIERRA_TEXT.notice, position: 'absolute', left: '67px', top: '28px', width: '111px', textAlign: 'center', whiteSpace: 'pre', color: '#f8f858' }}>{text}</div>
    </>
  );

  return (
    <AuthenticOverlay testId="authentic-setup" backgroundColor="#000">
      {step === 'count' && (
        <div data-testid="setup-count" style={{ position: 'absolute', inset: 0, border: '1px solid #000', backgroundColor: '#b8b8b8' }}>
          <h2 style={{ ...SIERRA_TEXT.dialog, position: 'absolute', left: 0, right: 0, top: '20px', margin: 0, textAlign: 'center', color: '#000' }}>
            How Many Players?
          </h2>
          {COUNT_LEFTS.map((left, i) => (
            <PictureButton
              key={left} testId={`setup-count-${i + 1}`} src={`players/badge_${i}.png`} label={`${i + 1}`}
              left={left} top={55} width={25} height={24}
              onClick={() => { setCount(i + 1); setStep('character'); }}
            />
          ))}
        </div>
      )}

      {step === 'character' && (
        <div data-testid="setup-character">
          <Sprite src="players/background/0_0.png" left={0} top={0} width={183} height={112} />
          <Sprite src={`players/1_${players.length}.png`} alt={`Player ${players.length + 1}`} left={42} top={1} width={13} height={12} />
          {CHARACTERS.map(({ buttonLeft, dimLeft, dimWidth }, i) =>
            players.some(p => p.characterIndex === i + 1) ? (
              <Sprite key={i} testId={`setup-taken-${i + 1}`} src={`players/0_${i}.png`} left={dimLeft} top={14} width={dimWidth} height={97} />
            ) : (
              <AuthenticButton
                key={i} testId={`setup-character-${i + 1}`} name="select" left={buttonLeft} label={`Character ${i + 1}`}
                onClick={() => { setCharacter(i + 1); setStep('goals'); }}
              />
            )
          )}
        </div>
      )}

      {step === 'goals' && !isExplaining && (
        <div data-testid="setup-goals">
          <GoalSliders
            title="set your goals" badge={players.length} goals={goals}
            onChange={(stat, goal) => setGoals(current => ({ ...current, [stat]: goal }))}
          />
          <AuthenticButton testId="setup-help" name="help" left={124} onClick={() => setIsExplaining(true)} label="What are the goals?" />
          <AuthenticButton
            testId="setup-next" name={players.length === count - 1 ? 'play' : 'next'} left={143} onClick={finishPlayer}
            label={players.length === count - 1 ? 'Play' : 'Next'}
          />
        </div>
      )}
      {step === 'goals' && isExplaining && <GoalDefinitions onClose={() => setIsExplaining(false)} />}

      {step === 'invite jones' && (
        <div data-testid="setup-invite-jones">
          {question('Would you like to\n\nchallenge Jones?')}
          <PictureButton testId="setup-jones-yes" src="title/3_0.png" label="Yes" left={80} top={62} width={89} height={16} onClick={() => setStep('difficulty')} />
          <PictureButton testId="setup-jones-no" src="title/3_1.png" label="No" left={80} top={87} width={89} height={16} onClick={() => onConfirm(players)} />
        </div>
      )}

      {step === 'difficulty' && (
        <div data-testid="setup-difficulty">
          {question('Would you\n\nlike Jones to:')}
          {DIFFICULTIES.map(({ label, handicap, top }, i) => (
            <PictureButton
              key={label} testId={`setup-difficulty-${i}`} src={`title/2_${i}.png`} label={label}
              left={67} top={top} width={111} height={14} onClick={() => chooseDifficulty(handicap)}
            />
          ))}
        </div>
      )}

      {step === 'jones goals' && (
        <div data-testid="setup-jones-goals">
          <GoalSliders title="jones goals" badge={JONES_BADGE} goals={jonesGoals} />
          <AuthenticButton testId="setup-start" name="done" left={143} onClick={addJones} label="Done" />
        </div>
      )}
    </AuthenticOverlay>
  );
}
