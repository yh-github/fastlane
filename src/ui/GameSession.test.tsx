import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GameSession } from './GameSession';
import { createMockCampaign, createTestGameState } from '../engine/testFactories';

const mockHandleAction = vi.fn();
const mockSetStreetRobberyNotice = vi.fn();
const mockSetGameState = vi.fn();
let mockEngineOverrides: Record<string, any> = {};

vi.mock('../hooks/useGameEngine', () => ({
  useGameEngine: (_campaign: any, initialGameState: any) => ({
    status: 'ready',
    campaign: _campaign,
    gameState: mockEngineOverrides.gameState ?? initialGameState,
    setGameState: mockSetGameState,
    logs: [],
    activePlayerIndex: 0,
    handleAction: mockHandleAction,
    handleNodeClick: vi.fn(),
    recordReplayAction: vi.fn(),
    replayData: null,
    streetRobberyNotice: mockEngineOverrides.streetRobberyNotice ?? null,
    setStreetRobberyNotice: mockSetStreetRobberyNotice,
    isTravelling: false,
  }),
}));

vi.mock('./GameMap', () => ({
  GameMap: () => <div data-testid="mock-game-map" />,
}));

vi.mock('./BuildingModal', () => ({
  BuildingModal: ({ currentBuildingId }: any) => (
    <div data-testid="mock-building-modal">Building: {currentBuildingId}</div>
  ),
}));

vi.mock('./Dashboard', () => ({
  Dashboard: ({ onOpenAttributeCard }: any) => (
    <div data-testid="mock-dashboard">
      <button data-testid="open-hud-attr" onClick={() => onOpenAttributeCard('time')}>
        Open Time Info
      </button>
    </div>
  ),
}));

vi.mock('./HudAttributeInfoModal', () => ({
  HudAttributeInfoModal: ({ attributeId }: any) => (
    <div data-testid="mock-hud-attr-modal">Attr: {attributeId}</div>
  ),
}));

vi.mock('./StreetRobberyModal', () => ({
  StreetRobberyModal: ({ lostAmount }: any) => (
    <div data-testid="mock-street-robbery-modal">Robbed: {lostAmount}</div>
  ),
}));

vi.mock('./CenterWalkAnimation', () => ({
  CenterWalkAnimation: () => null,
}));

vi.mock('./AnimationLayer', () => ({
  AnimationLayer: () => null,
}));

vi.mock('./GameLog', () => ({
  GameLog: () => null,
}));

vi.mock('../utils/saveManager', () => ({
  saveAutoSave: vi.fn(),
  clearAutoSave: vi.fn(),
  resolveCampaignId: (id: string) => id,
}));

describe('GameSession global Escape precedence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEngineOverrides = {};
  });

  function setupSession(options?: {
    hoursRemaining?: number;
    reenterCurrentLocationCost?: boolean;
    streetRobberyNotice?: any;
    pendingMiniGame?: any;
  }) {
    const campaign = createMockCampaign({
      buildings: [
        { id: 'bank', name: 'First Bank', archetype: 'bank', description: '' } as any,
      ],
      housing: [
        { id: 'low_cost', name: 'Low-Cost Housing', baseRent: 300, isRobberyImmune: false, homeNodeId: 'node_home', description: '' },
      ],
      map: {
        width: 800,
        height: 600,
        nodes: [
          { id: 'node_bank', x: 200, y: 100, buildingId: 'bank', connections: [] },
        ],
      },
    });

    const baseState = createTestGameState(
      campaign,
      [{ name: 'Alice', isAi: false }],
      'node_bank',
      {
        ...campaign.config.gameRules,
        reenterCurrentLocationCost: options?.reenterCurrentLocationCost ?? true,
        guiStyle: 'generated',
      }
    );

    const gameState = {
      ...baseState,
      turn: 1,
      phase: 'playing' as const,
      players: [
        {
          ...baseState.players[0],
          id: 'p1',
          name: 'Alice',
          position: 'node_bank',
          hoursRemaining: options?.hoursRemaining ?? 20,
          pendingMiniGame: options?.pendingMiniGame,
          turnFlags: { ...baseState.players[0].turnFlags, hasSeenWeekend: true, hasSeenEvents: true, enteredBuildingThisTurn: 'bank' } as any,
        },
      ],
    };

    mockEngineOverrides = {
      gameState,
      streetRobberyNotice: options?.streetRobberyNotice ?? null,
    };

    return render(
      <GameSession
        campaign={campaign}
        campaignId="test"
        initialGameState={gameState}
        onGameOver={vi.fn()}
        onQuitToTitle={vi.fn()}
        isResumed={true}
        initialActiveModal={{ type: 'building' }}
      />
    );
  }

  it('closes HudAttributeInfoModal first on Escape without dismissing streetRobberyNotice or building modal', () => {
    const onConfirm = vi.fn();
    setupSession({
      streetRobberyNotice: { lostAmount: 40, location: 'bank', onConfirm },
    });

    // Open HUD attribute modal on top of both streetRobberyNotice and BuildingModal
    fireEvent.click(screen.getByTestId('open-hud-attr'));
    expect(screen.getByTestId('mock-hud-attr-modal')).toBeInTheDocument();
    expect(screen.getByTestId('mock-street-robbery-modal')).toBeInTheDocument();
    expect(screen.getByTestId('mock-building-modal')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.queryByTestId('mock-hud-attr-modal')).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(mockSetStreetRobberyNotice).not.toHaveBeenCalled();
    expect(screen.getByTestId('mock-building-modal')).toBeInTheDocument();
    expect(mockHandleAction).not.toHaveBeenCalled();
  });

  it('confirms streetRobberyNotice before closing building modal on Escape', () => {
    const onConfirm = vi.fn();
    setupSession({
      streetRobberyNotice: { lostAmount: 40, location: 'bank', onConfirm },
    });

    expect(screen.getByTestId('mock-street-robbery-modal')).toBeInTheDocument();
    expect(screen.getByTestId('mock-building-modal')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('mock-building-modal')).toBeInTheDocument();
    expect(mockHandleAction).not.toHaveBeenCalled();
  });

  it('clears streetRobberyNotice via setter when onConfirm is absent', () => {
    setupSession({
      streetRobberyNotice: { lostAmount: 25, location: 'bank' },
    });

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(mockSetStreetRobberyNotice).toHaveBeenCalledWith(null);
    expect(screen.getByTestId('mock-building-modal')).toBeInTheDocument();
  });

  it('closes building modal and dispatches exit_building when hours remain and reenterCurrentLocationCost is true', () => {
    setupSession({ hoursRemaining: 15, reenterCurrentLocationCost: true });

    expect(screen.getByTestId('mock-building-modal')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.queryByTestId('mock-building-modal')).not.toBeInTheDocument();
    expect(mockHandleAction).toHaveBeenCalledWith({ type: 'exit_building' });
  });

  it('closes building modal and dispatches end-turn when hoursRemaining <= 0', () => {
    setupSession({ hoursRemaining: 0, reenterCurrentLocationCost: true });

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.queryByTestId('mock-building-modal')).not.toBeInTheDocument();
    expect(mockHandleAction).toHaveBeenCalledWith({ type: 'end-turn' });
  });

  it('does not close building modal on Escape when a pending mini-game/dilemma is active', () => {
    setupSession({
      pendingMiniGame: { itemTitle: 'Test Dilemma', options: [] },
    });

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.getByTestId('mock-building-modal')).toBeInTheDocument();
    expect(mockHandleAction).not.toHaveBeenCalled();
  });

  it('reports the winner by name when the game ends', () => {
    const campaign = createMockCampaign();
    const base = createTestGameState(campaign, [{ name: 'Alice', isAi: false }], 'node_bank', campaign.config.gameRules);
    const gameState = { ...base, phase: 'game-over' as const, winnerId: base.players[0].id };
    mockEngineOverrides = { gameState, streetRobberyNotice: null };
    const onGameOver = vi.fn();
    render(
      <GameSession
        campaign={campaign}
        campaignId="test"
        initialGameState={gameState}
        onGameOver={onGameOver}
        onQuitToTitle={vi.fn()}
        isResumed={true}
      />
    );
    expect(onGameOver).toHaveBeenCalledWith(expect.objectContaining({ playerName: 'Alice' }));
  });
});
