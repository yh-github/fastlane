import { describe, it, expect } from 'vitest';
import { getGoalProgress } from './goalProgress';
import { createMockCampaign, createTestGame } from './testFactories';

describe('getGoalProgress', () => {
  const campaign = createMockCampaign();
  const progress = (stat: string, overrides: object, exactSierraRules = false) => {
    const state = createTestGame(campaign, { hasEarnedIncome: true, currentJobId: campaign.jobs[0].id, ...overrides }, { exactSierraRules });
    return getGoalProgress(stat, state.players[0], state, campaign);
  };

  it('counts money and savings minus loans as wealth, once the player has earned something', () => {
    const money = { money: 1000, bankSavings: 2500, loanDebt: 500 };
    expect(progress('wealth', money)).toBe(30);
    expect(progress('wealth', { ...money, hasEarnedIncome: false })).toBe(0);
  });

  it('follows the scripts for education and career in the replicas', () => {
    expect(progress('education', { degrees: ['a', 'b'] }, true)).toBe(19);
    expect(progress('education', { degrees: ['a', 'b'] })).toBe(18);
    expect(progress('career', { dependability: 47 }, true)).toBe(50);
    expect(progress('career', { dependability: 47 })).toBe(58);
    expect(progress('career', { dependability: 47, currentJobId: null }, true)).toBe(0);
  });
});
