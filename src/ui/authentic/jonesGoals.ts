import { GOAL_STATS, HIGHEST_GOAL, LOWEST_GOAL, GOAL_STEP, clampGoal, sumGoals, type GoalStat, type SierraGoals } from './GoalSliders';

const clampTotal = (total: number) =>
  Math.min(GOAL_STATS.length * HIGHEST_GOAL, Math.max(GOAL_STATS.length * LOWEST_GOAL, total));

/**
 * Goals for Jones (script 237): about the player's total, spread differently.
 *
 * @param handicap Added to each goal: 10 to take it easy, 0 to play fair, -10 to go for broke
 */
export function makeJonesGoals(player: SierraGoals, handicap: number, random: () => number = Math.random): SierraGoals {
  const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
  const total = clampTotal(sumGoals(player) + GOAL_STATS.length * handicap);

  const wealth = clampGoal(player.wealth + handicap);
  const share = Math.floor((total - wealth) / 30);
  const pick = () => between(Math.max(1, share - 2), Math.min(10, share + 2)) * GOAL_STEP;
  const goals = { wealth, happiness: pick(), education: pick(), career: 0 };
  goals.career = total - sumGoals(goals);

  // What does not fit in the career goal is spread over the others
  const others: GoalStat[] = ['wealth', 'happiness', 'happiness', 'education', 'education'];
  while (goals.career < LOWEST_GOAL || goals.career > HIGHEST_GOAL) {
    const step = goals.career > HIGHEST_GOAL ? GOAL_STEP : -GOAL_STEP;
    const stat = others[between(0, others.length - 1)];
    const next = goals[stat] + step;
    if (next < LOWEST_GOAL || next > HIGHEST_GOAL) continue;
    goals[stat] = next;
    goals.career -= step;
  }
  return goals;
}
