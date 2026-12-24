/**
 * GoalSliders.tsx — The card with a player's four goals (script 236).
 *
 * Used twice, as in the original: to set the goals, and later to compare them
 * with how far the player got.
 */
import { useState } from 'react';
import { AuthenticButton, Sprite } from './AuthenticWindow';
import { SIERRA_TEXT } from './sierraStyle';

export const GOAL_STATS = ['wealth', 'happiness', 'education', 'career'] as const;
export type GoalStat = typeof GOAL_STATS[number];
export type SierraGoals = Record<GoalStat, number>;

export const LOWEST_GOAL = 10;
export const HIGHEST_GOAL = 100;
export const GOAL_STEP = 10;

const STAR_LEFTS = [32, 68, 104, 139];
const STAR_TOP = 38;
const MARKER_LEFTS = [30, 66, 102, 137];

export const clampGoal = (goal: number) =>
  Math.min(HIGHEST_GOAL, Math.max(LOWEST_GOAL, Math.round(goal / GOAL_STEP) * GOAL_STEP));

export const sumGoals = (goals: SierraGoals) => GOAL_STATS.reduce((sum, stat) => sum + goals[stat], 0);

/** `badge` of Jones; the players have 0 to 3. */
export const JONES_BADGE = 4;

/** Marks how far the player is: a line under way, a big star once the goal is reached. */
function ProgressMarker({ stat, progress, goal, left }: { stat: GoalStat; progress: number; goal: number; left: number }) {
  const isReached = progress >= goal;
  const value = isReached ? goal : Math.max(0, progress);
  return isReached
    ? <Sprite testId={`goal-marker-${stat}`} src="goals/3_1.png" alt="Reached" left={left} top={71 - Math.floor((value - 10) / 10) * 4} width={17} height={18} zIndex={7} />
    : <Sprite testId={`goal-marker-${stat}`} src="goals/3_0.png" alt={`${value}`} left={left} top={80 - Math.floor((value + 3) / 4)} width={14} height={10} zIndex={7} />;
}

const TITLES = { 'set your goals': 'goals/difficulty/0_0', 'jones goals': 'goals/difficulty/0_1', goals: 'goals/0_0' };

interface GoalSlidersProps {
  /** Number of the player, from 0, or `JONES_BADGE` */
  badge: number;
  goals: SierraGoals;
  /** Left out while the goals are being set. */
  progress?: SierraGoals;
  /** Left out when the goals can only be looked at. */
  onChange?: (stat: GoalStat, goal: number) => void;
  title: keyof typeof TITLES;
}

export function GoalSliders({ badge, goals, progress, onChange, title }: GoalSlidersProps) {
  const badgePicture = { src: `players/badge_${badge}.png`, top: 0, width: 25, height: 24 };
  return (
    <>
      <Sprite src="goals/1_0.png" left={0} top={0} width={183} height={112} />
      <Sprite src={`${TITLES[title]}.png`} alt={title} left={24} top={0} width={135} height={24} />
      <Sprite testId="goals-badge" left={0} {...badgePicture} />
      <Sprite left={158} {...badgePicture} />
      <div data-testid="goal-points" style={{ ...SIERRA_TEXT.dialog, position: 'absolute', left: '31px', top: '26px', color: '#000' }}>
        Goal Points = {sumGoals(goals)}
      </div>
      {GOAL_STATS.map((stat, i) => (
        <div key={stat}>
          <Sprite
            testId={`goal-star-${stat}`} src={`goals/2_${clampGoal(goals[stat]) / GOAL_STEP - 1}.png`}
            left={STAR_LEFTS[i]} top={STAR_TOP} width={14} height={51}
          />
          {progress && <ProgressMarker stat={stat} progress={progress[stat]} goal={goals[stat]} left={MARKER_LEFTS[i]} />}
          {onChange && (
            <input
              type="range"
              className="sierra-goal-slider"
              data-testid={`goal-slider-${stat}`}
              aria-label={stat}
              min={LOWEST_GOAL}
              max={HIGHEST_GOAL}
              step={GOAL_STEP}
              value={goals[stat]}
              onChange={event => onChange(stat, Number(event.target.value))}
              style={{ left: `${STAR_LEFTS[i] - 5}px`, top: `${STAR_TOP}px` }}
            />
          )}
        </div>
      ))}
    </>
  );
}

/** Words of script 229 */
const DEFINITIONS = [
  'Wealth is defined as the total accumulation of money, savings, and investments. Try the stock market, and be on the watch for Wild Willy. And most importantly... sorry, out of room.',
  'Happiness is accumulated by acquiring goods, achieving goals, taking time off from work, and helping little old ladies cross the street so that they don\'t get hit by any speeding marbles.',
  'Education is accumulated by attending the university and graduating from the classes offered. A computer and some reference books can be very beneficial to your studies.',
  'Career is achieved by working hard, climbing the corporate ladder, improving your skills, dependability, and advancing your education. Remember, hire a kid, they have all the answers.',
];
const CORNERS = [[0, 0], [147, 0], [0, 88], [147, 88]];

/** Explains what each goal means, one page each. */
export function GoalDefinitions({ onClose }: { onClose: () => void }) {
  const [page, setPage] = useState(0);
  return (
    <div data-testid="goal-definitions">
      <Sprite src="goals/4_0.png" left={0} top={0} width={183} height={112} />
      <Sprite src={`goals/5_${page}.png`} alt={GOAL_STATS[page]} left={41} top={4} width={102} height={16} />
      {CORNERS.map(([left, top]) => (
        <Sprite key={`${left}-${top}`} src={`goals/6_${page}.png`} left={left} top={top} width={36} height={24} />
      ))}
      <p style={{ ...SIERRA_TEXT.notice, position: 'absolute', left: '6px', top: '30px', width: '171px', margin: 0, textAlign: 'center', color: '#000' }}>
        {DEFINITIONS[page]}
      </p>
      <AuthenticButton testId="btn-definitions-next" name="next" left={47} onClick={() => setPage((page + 1) % DEFINITIONS.length)} label="Next" />
      <AuthenticButton testId="btn-definitions-done" name="done" left={106} onClick={onClose} label="Done" />
    </div>
  );
}
