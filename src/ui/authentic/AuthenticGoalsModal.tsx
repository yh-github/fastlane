/** AuthenticGoalsModal.tsx — Who's winning (script 238), and one player's goals up close (script 236). */
import { useEffect, useMemo, useState } from 'react';
import type { GameState } from '../../engine/gameState';
import type { CampaignBundle } from '../../engine/dataLoader';
import { getGoalProgress } from '../../engine/goalProgress';
import { AuthenticButton, AuthenticText, CourtyardWindow, Sprite } from './AuthenticWindow';
import { GOAL_STATS, GoalSliders, JONES_BADGE, type GoalStat, type SierraGoals } from './GoalSliders';
import { SIERRA_TEXT } from './sierraStyle';

interface AuthenticGoalsModalProps {
  gameState: GameState;
  campaign: CampaignBundle;
  onClose: () => void;
  onOpenStatus?: () => void;
  /** Shows this player's goals first. */
  initialSelectedPlayer?: number;
}

const COLUMN_WIDTH = 44;
/** How far the columns move to the right for one to four players. */
const COLUMN_OFFSETS = [65, 42, 21, 0];
const DEFAULT_GOAL = 50;

const forEachGoal = (value: (stat: GoalStat) => number) =>
  Object.fromEntries(GOAL_STATS.map(stat => [stat, value(stat)])) as SierraGoals;

export function AuthenticGoalsModal({ gameState, campaign, onClose, onOpenStatus, initialSelectedPlayer }: AuthenticGoalsModalProps) {
  const { players } = gameState;
  const [selected, setSelected] = useState<number | null>(initialSelectedPlayer ?? null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (selected !== null) setSelected(null);
        else onClose();
      } else if (event.key === 'F4') {
        event.preventDefault();
        onOpenStatus?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selected, onClose, onOpenStatus]);

  const standings = useMemo(() => {
    const stats = campaign.config.winConditions.map(condition => condition.stat);
    // Later editions have lifestyle in place of happiness
    const statOf = (goal: GoalStat) => (goal === 'happiness' && !stats.includes('happiness') ? 'lifestyle' : goal);

    return players.slice(0, COLUMN_OFFSETS.length).map((player, i) => {
      const goalOf = (stat: string) => player.goalAllotment?.[stat] ?? DEFAULT_GOAL;
      const progressOf = (stat: string) => Math.floor(getGoalProgress(stat, player, gameState, campaign));
      const total = stats.reduce((sum, stat) => sum + goalOf(stat), 0);
      const reached = stats.reduce((sum, stat) => sum + Math.min(progressOf(stat), goalOf(stat)), 0);
      return {
        player,
        goals: forEachGoal(goal => goalOf(statOf(goal))),
        progress: forEachGoal(goal => progressOf(statOf(goal))),
        percent: total > 0 ? Math.max(0, Math.floor((reached * 100) / total)) : 0,
        badge: player.isAi && player.characterIndex === 0 ? JONES_BADGE : i,
      };
    });
  }, [players, gameState, campaign]);

  const shown = selected === null ? null : standings[selected];

  return (
    <CourtyardWindow testId="goals-modal" onClose={onClose}>
        {shown ? (
          <div data-testid="goals-detailed-view">
            <GoalSliders title="goals" badge={shown.badge} goals={shown.goals} progress={shown.progress} />
          </div>
        ) : (
          <div data-testid="goals-thermometers-view">
            <Sprite src="status/bg_goals.png" alt="Who's Winning" left={0} top={0} width={183} height={112} />
            {standings.map(({ player, percent, badge }, i) => {
              const left = 18 + i * COLUMN_WIDTH + COLUMN_OFFSETS[standings.length - 1];
              const tens = Math.floor(percent / 10);
              const twos = Math.floor((percent % 10) / 2);
              return (
                <div key={player.id}>
                  <AuthenticText testId={`goals-percent-${i}`} font="notice" center={left + 7} top={25}>{`${percent}%`}</AuthenticText>
                  <Sprite testId={`goals-therm-${i}`} src={`status/thermometers/therm_${tens}.png`} left={left + 3} top={35} width={9} height={52} />
                  {tens < 10 && twos > 0 && (
                    <Sprite testId={`goals-fine-therm-${i}`} src={`status/thermometers/fine_therm_${twos}.png`} left={left + 4} top={83 - tens * 5} width={7} height={4} />
                  )}
                  <button
                    type="button"
                    data-testid={`goals-player-badge-${i}`}
                    onClick={() => setSelected(i)}
                    title={`Goals of ${player.name}`}
                    aria-label={`Goals of ${player.name}`}
                    style={{ position: 'absolute', left: `${left}px`, top: '90px', width: '15px', height: '14px', padding: 0, border: 'none', cursor: 'pointer' }}
                  >
                    <Sprite src={`status/players/player_${badge + 1}.png`} left={0} top={0} width={15} height={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {onOpenStatus && !shown && (
          <button
            type="button"
            onClick={onOpenStatus}
            data-testid="btn-switch-to-status"
            title="Status (F4)"
            style={{
              ...SIERRA_TEXT.list, position: 'absolute', left: '7px', top: '108px', height: '9px', padding: '0 3px',
              border: '1px solid #000', background: '#287850', color: '#a0f8e0', cursor: 'pointer', zIndex: 10,
            }}
          >
            Status
          </button>
        )}
        {/* From one player's goals, Done goes back to all players */}
        <AuthenticButton
          testId="btn-goals-done" name="done" left={143} label="Done"
          onClick={() => (selected === null ? onClose() : setSelected(null))}
        />
    </CourtyardWindow>
  );
}
