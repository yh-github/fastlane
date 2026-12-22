// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useGameEngine } from './useGameEngine';
import { createMockCampaign, createTestGameState } from '../engine/testFactories';
import type { GameState, PlayerState } from '../engine/gameState';
import * as mapRenderer from '../graphics/mapRenderer';
import * as aiEngine from '../engine/aiEngine';
import * as aiPacing from './gameEngine/aiPacing';
import * as turnProcessor from '../engine/turnProcessor';

vi.mock('../graphics/mapRenderer', () => ({
  animatePlayerPath: vi.fn().mockResolvedValue(undefined),
  pulsePlayer: vi.fn().mockResolvedValue(undefined),
  showMapClick: vi.fn(),
  animateRobberInterception: vi.fn().mockResolvedValue(undefined),
  animateDoorOpen: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../engine/aiEngine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../engine/aiEngine')>()),
  executeAITurn: vi.fn(),
}));

vi.mock('./gameEngine/aiPacing', () => ({
  simulateActionVisuals: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../engine/turnProcessor', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../engine/turnProcessor')>();
  return {
    ...actual,
    processTurnStart: vi.fn(actual.processTurnStart),
  };
});

describe('useGameEngine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function buildTwoNodeCampaign() {
    return createMockCampaign({
      buildings: [
        { id: 'home', name: 'Low-Cost Housing', archetype: 'home', description: '' } as any,
        { id: 'bank', name: 'First Bank', archetype: 'bank', description: '' } as any,
      ],
      housing: [
        { id: 'low_cost', name: 'Low-Cost Housing', baseRent: 300, isRobberyImmune: false, homeNodeId: 'node_home', description: '' },
      ],
      map: {
        width: 800,
        height: 600,
        nodes: [
          { id: 'node_home', x: 100, y: 100, buildingId: 'home', connections: ['node_bank'] },
          { id: 'node_bank', x: 200, y: 100, buildingId: 'bank', connections: ['node_home'] },
        ],
        edges: [
          { from: 'node_home', to: 'node_bank', waypoints: 14 },
        ],
      },
      config: {
        timeRules: {
          hoursPerTurn: 60,
          buildingEntryCost: 2,
        },
        mapRules: {
          movementCostModel: 'hops',
          movementCostPerNode: 1,
        } as any,
      },
    });
  }

  function makeState(
    campaign: ReturnType<typeof buildTwoNodeCampaign>,
    playerOverrides: Partial<PlayerState>,
    ruleOverrides: Record<string, any> = {},
    isAi = false
  ): GameState {
    const base = createTestGameState(
      campaign,
      [{ name: isAi ? 'Bot' : 'Alice', isAi }],
      'node_home',
      {
        ...campaign.config.gameRules,
        turnStartAtHome: false,
        ...ruleOverrides,
      }
    );
    return {
      ...base,
      phase: 'playing',
      turn: 1,
      players: [
        {
          ...base.players[0],
          id: isAi ? 'ai1' : 'p1',
          isAi,
          position: 'node_home',
          currentHousingId: 'low_cost',
          turnFlags: { ...base.players[0].turnFlags, hasSeenWeekend: true, hasSeenEvents: true, ...(playerOverrides.turnFlags || {}) },
          ...playerOverrides,
        },
      ],
    };
  }

  it('moves player to another building, charges movement + entry cost, sets enteredBuildingThisTurn, and opens modal', async () => {
    const campaign = buildTwoNodeCampaign();
    const initialState = makeState(
      campaign,
      { hoursRemaining: 20 },
      { reenterCurrentLocationCost: true }
    );

    const openModal = vi.fn();
    const closeModal = vi.fn();
    const setIsAnimating = vi.fn();
    const triggerAnim = vi.fn();

    const { result } = renderHook(() =>
      useGameEngine(campaign, initialState, campaign.config.gameRules, triggerAnim, setIsAnimating, false, openModal, closeModal)
    );

    await act(async () => {
      await result.current.handleAction({ type: 'move', nodeId: 'node_bank' });
    });

    expect(mapRenderer.animatePlayerPath).toHaveBeenCalledTimes(1);
    const updatedPlayer = result.current.gameState.players[0];
    expect(updatedPlayer.position).toBe('node_bank');
    // 1h hop + 2h entry cost = 3h spent -> 17h left
    expect(updatedPlayer.hoursRemaining).toBe(17);
    expect(updatedPlayer.turnFlags.enteredBuildingThisTurn).toBe('bank');
    expect(closeModal).toHaveBeenCalled();
    expect(openModal).toHaveBeenCalledWith({ type: 'building' });
    expect(setIsAnimating).toHaveBeenLastCalledWith(false);
  });

  it('handles exit_building and re-entering the same building with entry cost when reenterCurrentLocationCost is true', async () => {
    const campaign = buildTwoNodeCampaign();
    const initialState = makeState(
      campaign,
      {
        hoursRemaining: 20,
        turnFlags: {
          hasSeenWeekend: true,
          hasSeenEvents: true,
          enteredBuildingThisTurn: 'home',
        } as any,
      },
      { reenterCurrentLocationCost: true }
    );

    const openModal = vi.fn();
    const closeModal = vi.fn();

    const { result } = renderHook(() =>
      useGameEngine(campaign, initialState, campaign.config.gameRules, vi.fn(), vi.fn(), false, openModal, closeModal)
    );

    closeModal.mockClear();

    // Exit building clears enteredBuildingThisTurn
    await act(async () => {
      await result.current.handleAction({ type: 'exit_building' });
    });

    expect(closeModal).toHaveBeenCalledTimes(1);
    expect(result.current.gameState.players[0].turnFlags.enteredBuildingThisTurn).toBeUndefined();

    // Re-enter the same building charges entryCost (2h) and sets enteredBuildingThisTurn again
    await act(async () => {
      await result.current.handleAction({ type: 'move', nodeId: 'node_home' });
    });

    expect(result.current.gameState.players[0].hoursRemaining).toBe(18);
    expect(result.current.gameState.players[0].turnFlags.enteredBuildingThisTurn).toBe('home');
    expect(openModal).toHaveBeenCalledWith({ type: 'building' });
  });

  it('guards against double-clicking end-turn while an end-turn sequence is already in flight', async () => {
    const campaign = buildTwoNodeCampaign();
    const initialState = makeState(campaign, { hoursRemaining: 10 });

    const { result } = renderHook(() =>
      useGameEngine(campaign, initialState, campaign.config.gameRules, vi.fn(), vi.fn(), false, vi.fn(), vi.fn())
    );

    const callsBefore = vi.mocked(turnProcessor.processTurnStart).mock.calls.length;

    let firstPromise!: Promise<any>;
    let secondPromise!: Promise<any>;
    await act(async () => {
      firstPromise = result.current.handleAction({ type: 'end_turn' });
      secondPromise = result.current.handleAction({ type: 'end_turn' });
      await vi.advanceTimersByTimeAsync(200);
      await Promise.all([firstPromise, secondPromise]);
    });

    const callsAfter = vi.mocked(turnProcessor.processTurnStart).mock.calls.length;
    expect(callsAfter - callsBefore).toBe(1);
    expect(result.current.gameState.turn).toBe(2);
  });

  it('cancels the AI turn loop cleanly on unmount without executing further AI actions', async () => {
    const campaign = buildTwoNodeCampaign();
    const initialState = makeState(campaign, { hoursRemaining: 20 }, {}, true);

    let resolvePulse!: () => void;
    vi.mocked(mapRenderer.pulsePlayer).mockImplementationOnce(
      () => new Promise<void>((resolve) => { resolvePulse = resolve; })
    );
    vi.mocked(aiEngine.executeAITurn).mockReturnValue([{ type: 'move', nodeId: 'node_bank' } as any]);

    const setIsAnimating = vi.fn();
    const { unmount } = renderHook(() =>
      useGameEngine(campaign, initialState, campaign.config.gameRules, vi.fn(), setIsAnimating, false, vi.fn(), vi.fn())
    );

    expect(mapRenderer.pulsePlayer).toHaveBeenCalledTimes(1);

    // Unmount before pulse finishes -> sets cancelled = true
    unmount();

    await act(async () => {
      resolvePulse();
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(aiEngine.executeAITurn).not.toHaveBeenCalled();
    expect(aiPacing.simulateActionVisuals).not.toHaveBeenCalled();
  });

  it('ends the AI turn even when the planner never runs out of ideas', async () => {
    const campaign = buildTwoNodeCampaign();
    const initialState = makeState(campaign, { hoursRemaining: 20, money: 0 }, {}, true);
    // Refused every time: costs no hours, so only the action cap can stop it
    vi.mocked(aiEngine.executeAITurn).mockReturnValue([{ type: 'buy', itemId: 'color_tv' } as any]);

    const { result, unmount } = renderHook(() =>
      useGameEngine(campaign, initialState, campaign.config.gameRules, vi.fn(), vi.fn(), false, vi.fn(), vi.fn())
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(aiEngine.MAX_AI_ACTIONS_PER_TURN * 700 + 2000);
    });

    expect(result.current.gameState.turn).toBeGreaterThan(1);
    unmount();
  });

  it('walking does not change the state it started from', async () => {
    const campaign = buildTwoNodeCampaign();
    const initialState = makeState(
      campaign,
      { hoursRemaining: 20, turnFlags: { hasSeenWeekend: true, enteredBuildingThisTurn: 'home' } as any },
      { autoEquipBestClothes: true }
    );
    initialState.players[0].inventory = {
      ...initialState.players[0].inventory, selectedClothes: 'casual', casualClothesWeeks: 5, dressClothesWeeks: 5,
    };
    const before = structuredClone(initialState);

    const { result } = renderHook(() =>
      useGameEngine(campaign, initialState, campaign.config.gameRules, vi.fn(), vi.fn(), false, vi.fn(), vi.fn())
    );
    await act(async () => {
      await result.current.handleAction({ type: 'move', nodeId: 'node_bank' });
    });

    expect(result.current.gameState.players[0].inventory.selectedClothes).toBe('dress');
    expect(initialState).toEqual(before);
  });
});
