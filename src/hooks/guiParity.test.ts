// @vitest-environment jsdom
/**
 * Plays the same game through the GUI hook and straight through the engine
 * controller. Any rule the GUI applies on its own shows up here as a difference.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useGameEngine } from './useGameEngine';
import { loadCampaign, type CampaignBundle } from '../engine/dataLoader';
import { createInitialGameState, type GameState } from '../engine/gameState';
import { getControllerActions, processControllerAction, type ControllerAction } from '../engine/gameController';
import { isInsideBuilding } from '../engine/buildingExit';
import { replayGame } from '../engine/replayGame';
import { Random } from '../utils/rng';

vi.mock('../graphics/mapRenderer', () => ({
  animatePlayerPath: vi.fn().mockResolvedValue(undefined),
  pulsePlayer: vi.fn().mockResolvedValue(undefined),
  showMapClick: vi.fn(),
  animateRobberInterception: vi.fn().mockResolvedValue(undefined),
  animateDoorOpen: vi.fn().mockResolvedValue(undefined),
}));

const goals = { wealth: 50, happiness: 50, education: 50, career: 50 };

function createStart(campaign: CampaignBundle, playerCount: number, seed: number): GameState {
  const players = Array.from({ length: playerCount }, (_, i) => ({ name: `Player ${i + 1}`, isAi: false, goals }));
  const state = createInitialGameState(campaign, players, campaign.housing[0].homeNodeId, {}, seed);
  state.phase = 'playing';
  // Late enough, and rich enough, for Wild Willy to be out on the street
  state.turn = 8;
  for (const player of state.players) player.money = 2000;
  return state;
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

/** The same game on the engine alone, as the CLI plays it. */
class EngineGame {
  state: GameState;
  playerIndex = 0;
  robberies = 0;
  readonly campaign: CampaignBundle;

  constructor(state: GameState, campaign: CampaignBundle) {
    this.state = state;
    this.campaign = campaign;
  }

  play(action: ControllerAction) {
    const player = () => this.state.players[this.playerIndex];
    if (action.type === 'move' && player().hoursRemaining <= 0) return this.apply({ type: 'end_turn' });
    this.apply(action);
    if (action.type === 'move' && player().hoursRemaining <= 0) this.apply({ type: 'end_turn' });
  }

  private apply(action: ControllerAction) {
    const moneyBefore = this.state.players[this.playerIndex].money;
    const inside = isInsideBuilding(this.state.players[this.playerIndex], this.campaign);
    const result = processControllerAction(this.state, this.campaign, this.playerIndex, inside, action);
    const logs = [result.actionLog ?? []].flat();
    if (result.robbery || (action.type === 'move' && moneyBefore > 0 && logs.some(l => l.key === 'log.robbery'))) this.robberies++;
    this.state = result.state;
    this.playerIndex = result.nextPlayerIndex;
  }
}

function pickAction(game: EngineGame, rng: Random): ControllerAction {
  const { state, campaign, playerIndex } = game;
  const player = state.players[playerIndex];
  if (player.offeredWeekendCards?.length && !player.turnFlags.hasSeenWeekend) {
    return { type: 'resolve_weekend', cardId: player.offeredWeekendCards[0].id };
  }
  if (!player.turnFlags.hasSeenEvents) return { type: 'acknowledge_events' };
  if (!player.turnFlags.hasSeenWeekend) return { type: 'start_week' };
  if (player.pendingMiniGame || player.pendingAppraisalDilemma) return { type: 'resolve_mini_game', choiceIndex: 0 };

  const roll = rng.next();
  if (roll < 0.04) return { type: 'end_turn' };
  if (roll < 0.06) return { type: 'debug_queue_event', event: { id: 'mugging', type: 'street_robbery', playerId: player.id } };
  if (roll < 0.11) return { type: 'move', nodeId: player.position };
  if (roll < 0.3) {
    const robbable = campaign.map.nodes.filter(n => n.buildingId === 'bank' || n.buildingId === 'blacks_market');
    return { type: 'move', nodeId: robbable[Math.floor(rng.next() * robbable.length)].id };
  }
  const choices = getControllerActions(player, state, campaign, true)
    .map(choice => choice.action)
    .filter(action => action.type !== 'enter_building');
  return choices[Math.floor(rng.next() * choices.length)];
}

describe('GUI and engine play the same game', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['1990_classic_floppy', 1],
    ['1990_classic_cdrom', 2],
    ['qol_improved', 2],
    ['advanced', 1],
    ['advanced_2000', 3],
    ['scrubs', 1],
  ])('%s with %i player(s)', async (campaignId, playerCount) => {
    const campaign = await loadCampaign(campaignId);
    const start = deepFreeze(createStart(campaign, playerCount, 4242));
    const engine = new EngineGame(start, campaign);

    const noop = () => {};
    const { result, unmount } = renderHook(() =>
      useGameEngine(campaign, start, campaign.config.gameRules, noop, noop, false, noop, noop)
    );

    const rng = new Random(99);
    for (let step = 0; step < 400 && engine.state.phase === 'playing'; step++) {
      const action = pickAction(engine, rng);
      engine.play(action);

      await act(async () => {
        result.current.handleAction(action);
        await vi.advanceTimersByTimeAsync(150);
      });
      if (result.current.streetRobberyNotice) {
        await act(async () => {
          result.current.streetRobberyNotice!.onConfirm!();
          await vi.advanceTimersByTimeAsync(150);
        });
      }

      expect(result.current.gameState, `step ${step}: ${JSON.stringify(action)}`).toEqual(engine.state);
      expect(result.current.activePlayerIndex).toBe(engine.playerIndex);
    }

    expect(engine.state.turn).toBeGreaterThan(start.turn);
    expect(engine.robberies).toBeGreaterThan(0);
    // The recorded session alone is enough to reproduce the whole game
    expect(replayGame(JSON.parse(JSON.stringify(result.current.replayData)), campaign)).toEqual(engine.state);
    unmount();
  });
});
