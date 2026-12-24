import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '../src/i18n';
import { AuthenticSetupScreen } from '../src/ui/authentic/AuthenticSetupScreen';
import { AuthenticWinnerScreen } from '../src/ui/authentic/AuthenticWinnerScreen';
import { GOAL_STATS, sumGoals } from '../src/ui/authentic/GoalSliders';
import { makeJonesGoals } from '../src/ui/authentic/jonesGoals';

const click = (testId: string) => fireEvent.click(screen.getByTestId(testId));

describe('AuthenticSetupScreen (Scripts 235-237 and 239)', () => {
  it('sets up a game against Jones', () => {
    const onConfirm = vi.fn();
    render(<AuthenticSetupScreen onConfirm={onConfirm} />);
    click('setup-count-1');
    click('setup-character-3');
    fireEvent.change(screen.getByTestId('goal-slider-wealth'), { target: { value: '80' } });
    click('setup-next');
    click('setup-jones-yes');
    click('setup-difficulty-1');
    click('setup-start');

    const [player, jones] = onConfirm.mock.calls[0][0];
    expect(player).toEqual({
      name: 'Player 1', isAi: false, characterIndex: 3, goals: { wealth: 80, happiness: 50, education: 50, career: 50 },
    });
    expect(jones).toMatchObject({ name: 'Jones', isAi: true, characterIndex: 0 });
    expect(sumGoals(jones.goals)).toBe(230);
  });

  it('starts without Jones when he is not invited', () => {
    const onConfirm = vi.fn();
    render(<AuthenticSetupScreen onConfirm={onConfirm} />);
    ['setup-count-1', 'setup-character-1', 'setup-next', 'setup-jones-no'].forEach(click);
    expect(onConfirm.mock.calls[0][0]).toHaveLength(1);
  });

  it('gives every player a character of their own and does not offer Jones', () => {
    const onConfirm = vi.fn();
    render(<AuthenticSetupScreen onConfirm={onConfirm} />);
    ['setup-count-2', 'setup-character-2', 'setup-next'].forEach(click);
    expect(screen.queryByTestId('setup-character-2')).toBeNull();
    expect(screen.getByTestId('setup-taken-2')).toBeInTheDocument();
    ['setup-character-4', 'setup-next'].forEach(click);
    expect(onConfirm.mock.calls[0][0].map((p: any) => p.characterIndex)).toEqual([2, 4]);
  });

  it('explains the goals', () => {
    render(<AuthenticSetupScreen onConfirm={vi.fn()} />);
    ['setup-count-1', 'setup-character-1', 'setup-help'].forEach(click);
    expect(screen.getByTestId('goal-definitions')).toHaveTextContent(/^Wealth is defined/);
    click('btn-definitions-next');
    expect(screen.getByTestId('goal-definitions')).toHaveTextContent(/^Happiness/);
    click('btn-definitions-done');
    expect(screen.getByTestId('setup-goals')).toBeInTheDocument();
  });
});

describe('makeJonesGoals (Script 237)', () => {
  const uneven = { wealth: 100, happiness: 10, education: 10, career: 10 };
  const all = (goal: number) => ({ wealth: goal, happiness: goal, education: goal, career: goal });

  it.each([
    ['easy', all(50), 10, 240], ['fair', all(50), 0, 200], ['hard', all(50), -10, 160],
    ['highest', all(100), 10, 400], ['lowest', all(10), -10, 40], ['uneven', uneven, 0, 130],
  ])('spreads the total within the limits: %s', (_, player, handicap, total) => {
    for (let i = 0; i < 200; i++) {
      const goals = makeJonesGoals(player, handicap);
      expect(sumGoals(goals)).toBe(total);
      for (const stat of GOAL_STATS) {
        expect(goals[stat] % 10).toBe(0);
        expect(goals[stat]).toBeGreaterThanOrEqual(10);
        expect(goals[stat]).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe('AuthenticWinnerScreen (Script 234)', () => {
  it('puts the winner on the pedestal in their own clothes', () => {
    const onPlayAgain = vi.fn();
    render(<AuthenticWinnerScreen winner={{ name: 'Pat', characterIndex: 2, clothes: 'dress' }} turn={12} onPlayAgain={onPlayAgain} />);
    expect(screen.getByTestId('winner-figure')).toHaveAttribute('src', '/assets/authentic/winner/figure_2_dress.png');
    expect(screen.getByTestId('authentic-winner-screen')).toHaveTextContent(/Pat.*12/);
    click('btn-winner-play-again');
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
  });
});
