import { describe, it, expect } from 'vitest';
import { loadCampaign, type CampaignBundle } from './dataLoader';
import { createInitialGameState, type GameState } from './gameState';
import { AiTurnMemory, executeAITurn, MAX_AI_ACTIONS_PER_TURN, selectAiWeekendCard } from './aiEngine';
import { processControllerAction, type ControllerAction } from './gameController';
import { createTestPlayer } from './testFactories';

describe('AiTurnMemory', () => {
  const player = createTestPlayer({ money: 100, hoursRemaining: 60 });
  const buy = { type: 'buy', itemId: 'tv' } as const;

  it('remembers an action that used neither time nor money', () => {
    const memory = new AiTurnMemory();
    memory.recordOutcome(buy, player, { ...player });
    expect(memory.isRejected(buy)).toBe(true);
    expect(memory.isRejected({ type: 'buy', itemId: 'radio' })).toBe(false);
  });

  it('does not count a successful action as refused', () => {
    const memory = new AiTurnMemory();
    memory.recordOutcome(buy, player, { ...player, money: player.money - 1 });
    expect(memory.isRejected(buy)).toBe(false);
  });

  it('allows a retry after resting', () => {
    const memory = new AiTurnMemory();
    memory.recordOutcome(buy, player, player);
    memory.recordOutcome({ type: 'relax' }, player, { ...player, hoursRemaining: player.hoursRemaining - 6 });
    expect(memory.isRejected(buy)).toBe(false);
  });
});

/** Plays AI turns and returns the most actions any single turn needed. */
function playAiGame(campaign: CampaignBundle, seed: number, turns: number): { state: GameState; mostActions: number } {
  let state = createInitialGameState(
    campaign,
    [{ name: 'AI', isAi: true, goals: { wealth: 50, happiness: 50, education: 50, career: 50 } }],
    campaign.housing[0].homeNodeId,
    {},
    seed
  );
  const act = (action: ControllerAction) => {
    state = processControllerAction(state, campaign, 0, false, action).state;
  };
  act({ type: 'end_turn' });

  let mostActions = 0;
  for (let t = 0; t < turns && state.phase !== 'game-over'; t++) {
    const cards = state.players[0].offeredWeekendCards;
    if (cards?.length) act({ type: 'resolve_weekend', cardId: selectAiWeekendCard(state.players[0], cards) });

    const memory = new AiTurnMemory();
    let count = 0;
    while (count <= MAX_AI_ACTIONS_PER_TURN) {
      const [action] = executeAITurn(state.players[0], state, campaign, memory);
      if (!action) break;
      const before = state.players[0];
      act(action);
      memory.recordOutcome(action, before, state.players[0]);
      count++;
    }
    mostActions = Math.max(mostActions, count);
    act({ type: 'end_turn' });
  }
  return { state, mostActions };
}

describe('AI turns', () => {
  it.each(['1990_classic_floppy', '1990_classic_cdrom', 'qol_improved', 'advanced', 'advanced_2000', 'scrubs'])(
    'finishes every turn in %s without hitting the action cap',
    async (campaignId) => {
      const campaign = await loadCampaign(campaignId);
      for (const seed of [7919, 15838, 23757]) {
        const { state, mostActions } = playAiGame(campaign, seed, 40);
        expect(state.turn).toBeGreaterThan(1);
        expect(mostActions).toBeLessThan(MAX_AI_ACTIONS_PER_TURN);
      }
    }
  );
});
