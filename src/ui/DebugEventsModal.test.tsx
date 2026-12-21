import { createTestGameState, createMockCampaign } from '../engine/testFactories';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DebugEventsModal } from './DebugEventsModal';

const mockCampaign = createMockCampaign();

describe('DebugEventsModal UI', () => {
  it('renders global economy controls and updates state', () => {
    const state = createTestGameState(mockCampaign, [{ name: 'Player 1', isAi: false, goals: {} }], 'node_low_cost');
    const setGameState = vi.fn();
    const onClose = vi.fn();

    render(
      <DebugEventsModal
        gameState={state}
        setGameState={setGameState}
        campaign={mockCampaign}
        onClose={onClose}
      />
    );

    expect(screen.getByText(/Debug Events & Economy/i)).toBeDefined();
    expect(screen.getByText(/Global Economy Controls/i)).toBeDefined();

    // Check sliders / number inputs exist
    const inputs = screen.getAllByRole('spinbutton');
    expect(inputs.length).toBeGreaterThanOrEqual(2);

    // Update economic index
    fireEvent.change(inputs[0], { target: { value: '85' } });
    expect(setGameState).toHaveBeenCalled();
  });

  it('allows queuing and dequeuing events for a player', () => {
    const state = createTestGameState(mockCampaign, [{ name: 'Player 1', isAi: false, goals: {} }], 'node_low_cost');
    state.players[0].inventory.lotteryTickets = 3;
    let currentState = state;
    const setGameState = vi.fn((updater) => {
      if (typeof updater === 'function') {
        currentState = updater(currentState);
      } else {
        currentState = updater;
      }
    });
    const onClose = vi.fn();

    const { rerender } = render(
      <DebugEventsModal
        gameState={currentState}
        setGameState={setGameState}
        campaign={mockCampaign}
        onClose={onClose}
      />
    );

    // Switch to Player 1 tab
    const playerTab = screen.getByText(/Player 1/i);
    fireEvent.click(playerTab);

    // Find Lottery Win row and click its Queue button
    const queueButtons = screen.getAllByRole('button', { name: /Queue \(Next Turn\)/i });
    const enabledQueueButton = queueButtons.find(b => !b.hasAttribute('disabled'));
    expect(enabledQueueButton).toBeDefined();
    fireEvent.click(enabledQueueButton!);

    expect(setGameState).toHaveBeenCalled();
    expect(currentState.debugQueue?.length).toBe(1);

    // Rerender with updated state
    rerender(
      <DebugEventsModal
        gameState={currentState}
        setGameState={setGameState}
        campaign={mockCampaign}
        onClose={onClose}
      />
    );

    // Dequeue button should now be visible
    const dequeueBtn = screen.getByText(/Dequeue/i);
    expect(dequeueBtn).toBeDefined();
    fireEvent.click(dequeueBtn);
    expect(currentState.debugQueue?.length).toBe(0);
  });

  it('allows adjusting cash, mess, housing, and durable items via Sandbox panel', () => {
    const state = createTestGameState(mockCampaign, [{ name: 'Player 1', isAi: false, goals: {} }], 'node_low_cost');
    let currentState = state;
    const setGameState = vi.fn((updater) => {
      if (typeof updater === 'function') {
        currentState = updater(currentState);
      } else {
        currentState = updater;
      }
    });
    const onClose = vi.fn();

    render(
      <DebugEventsModal
        gameState={currentState}
        setGameState={setGameState}
        campaign={mockCampaign}
        onClose={onClose}
      />
    );

    // Switch to Player 1 tab
    fireEvent.click(screen.getByText(/Player 1/i));

    // Verify Sandbox panel is visible
    expect(screen.getByText(/Player & Apartment Sandbox/i)).toBeInTheDocument();

    // Click +$500 cash button
    const plus500Btn = screen.getByRole('button', { name: /\+\$500/i });
    fireEvent.click(plus500Btn);
    expect(setGameState).toHaveBeenCalled();
    expect(currentState.players[0].money).toBe(state.players[0].money + 500);

    // Click 30 (Dirty) mess button
    const dirtyMessBtn = screen.getByRole('button', { name: /30 \(Dirty\)/i });
    fireEvent.click(dirtyMessBtn);
    expect(setGameState).toHaveBeenCalled();
    expect(currentState.players[0].mess).toBe(30);

    // Switch housing to Penthouse
    const penthouseBtn = screen.getByRole('button', { name: /Penthouse/i });
    fireEvent.click(penthouseBtn);
    expect(setGameState).toHaveBeenCalled();
    expect(currentState.players[0].currentHousingId).toBe('penthouse');

    // Toggle Refrigerator
    const fridgeToggle = screen.getByRole('button', { name: /\+ Refrigerator/i });
    fireEvent.click(fridgeToggle);
    expect(setGameState).toHaveBeenCalled();
    expect(currentState.players[0].inventory.appliances.some(a => a.id === 'refrigerator')).toBe(true);

    // Open Interactive Sandbox Mockups
    const openSandboxBtn = screen.getByRole('button', { name: /Open Mockup Playground/i });
    fireEvent.click(openSandboxBtn);
    expect(screen.getByText(/Apartment Visual Mockups/i)).toBeInTheDocument();
  });

  it('renders mobile-responsive debug modal structure and handles close actions', () => {
    const state = createTestGameState(mockCampaign, [{ name: 'Player 1', isAi: false, goals: {} }], 'node_low_cost');
    const onClose = vi.fn();

    render(
      <DebugEventsModal
        gameState={state}
        setGameState={() => {}}
        campaign={mockCampaign}
        onClose={onClose}
      />
    );

    // Verify modal content container has mobile-responsive class
    const modalContent = screen.getByTestId('debug-events-modal-content');
    expect(modalContent).toHaveClass('debug-events-modal-content');

    // Verify top close button has accessible close class and calls onClose
    const closeBtn = modalContent.querySelector('.debug-events-modal__close') as HTMLButtonElement;
    expect(closeBtn).toBeInTheDocument();
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);

    // Verify footer close button also calls onClose
    const footerCloseBtn = modalContent.querySelector('.debug-modal-footer .action-panel__btn') as HTMLButtonElement;
    expect(footerCloseBtn).toBeInTheDocument();
    fireEvent.click(footerCloseBtn);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('emits replayable DebugAction records via onRecordDebugAction for all debug interventions', () => {
    const state = createTestGameState(mockCampaign, [{ name: 'Player 1', isAi: false, goals: {} }], 'node_low_cost');
    let currentState = state;
    const setGameState = vi.fn((updater) => {
      currentState = typeof updater === 'function' ? updater(currentState) : updater;
    });
    const onRecordDebugAction = vi.fn();

    render(
      <DebugEventsModal
        gameState={currentState}
        setGameState={setGameState}
        campaign={mockCampaign}
        onRecordDebugAction={onRecordDebugAction}
        onClose={vi.fn()}
      />
    );

    // Update economy index
    const inputs = screen.getAllByRole('spinbutton');
    fireEvent.change(inputs[0], { target: { value: '25' } });
    expect(onRecordDebugAction).toHaveBeenCalledWith({
      type: 'debug_set_economy_index',
      value: 25,
    });

    // Switch to Player 1 tab and apply cash / mess / housing / appliance interventions
    fireEvent.click(screen.getByText(/Player 1/i));
    fireEvent.click(screen.getByRole('button', { name: /\+\$2,000/i }));
    expect(onRecordDebugAction).toHaveBeenCalledWith({
      type: 'debug_update_cash',
      playerId: state.players[0].id,
      delta: 2000,
    });

    fireEvent.click(screen.getByRole('button', { name: /\+\$500/i }));
    expect(onRecordDebugAction).toHaveBeenCalledWith({
      type: 'debug_update_cash',
      playerId: state.players[0].id,
      delta: 500,
    });
    expect(currentState.players[0].money).toBe(state.players[0].money + 2500);

    fireEvent.click(screen.getByRole('button', { name: /Penthouse/i }));
    expect(onRecordDebugAction).toHaveBeenCalledWith({
      type: 'debug_set_housing',
      playerId: state.players[0].id,
      housingId: 'penthouse',
    });

    fireEvent.click(screen.getByRole('button', { name: /\+ Refrigerator/i }));
    expect(onRecordDebugAction).toHaveBeenCalledWith({
      type: 'debug_toggle_appliance',
      playerId: state.players[0].id,
      itemId: 'refrigerator',
      condition: 'new',
    });
  });
});
