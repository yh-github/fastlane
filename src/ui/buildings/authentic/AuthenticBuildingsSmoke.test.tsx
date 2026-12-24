// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { createMockCampaign, createTestPlayer } from '../../../engine/testFactories';
import { AuthenticPawnShop } from './AuthenticPawnShop';
import { AuthenticUniversity } from './AuthenticUniversity';
import { AuthenticRentOffice } from './AuthenticRentOffice';
import { AuthenticEmploymentOffice } from './AuthenticEmploymentOffice';
import { AuthenticBlacksMarket } from './AuthenticBlacksMarket';
import { AuthenticFactory } from './AuthenticFactory';
import { AuthenticQtClothing } from './AuthenticQtClothing';
import { AuthenticSocketCity } from './AuthenticSocketCity';
import { AuthenticZMart } from './AuthenticZMart';

function buildAuthenticCampaign(overrides: { id?: string } = {}) {
  const base = createMockCampaign({
    id: overrides.id ?? '1990_classic_floppy',
    config: {
      economyRules: {
        pawnPayoutRate: 0.4,
        pawnRedeemRate: 0.5,
      },
      timeRules: {
        relaxCost: 6,
        studySessionCost: 6,
        workSessionCost: 6,
      },
    },
  });

  return {
    ...base,
    buildings: [
      {
        id: 'pawn_shop',
        name: "Curly's Pawn Shop",
        archetype: 'pawnshop',
        spritePath: 'images/pawn.png',
        description: 'Pawn shop',
        inventory: [{ itemId: 'color_tv', priceOverride: 200 }],
      },
      {
        id: 'university',
        name: 'Hi-Tech U',
        archetype: 'university',
        spritePath: 'images/uni.png',
        description: 'University',
      },
      {
        id: 'apartment_complex',
        name: 'Rent Office',
        archetype: 'housing',
        spritePath: 'images/rent.png',
        description: 'Rent Office',
      },
      {
        id: 'blacks_market',
        name: "Black's Market",
        archetype: 'store',
        spritePath: 'images/bm.png',
        description: 'Grocery',
        inventory: [{ itemId: 'food_1week', priceOverride: 55 }],
      },
      {
        id: 'factory',
        name: 'Factory',
        archetype: 'work',
        spritePath: 'images/factory.png',
        description: 'Factory',
      },
      {
        id: 'qt_clothing',
        name: 'QT Clothing',
        archetype: 'store',
        spritePath: 'images/qt.png',
        description: 'Clothing',
        inventory: [{ itemId: 'business_suit', priceOverride: 250 }],
      },
      {
        id: 'socket_city',
        name: 'Socket City',
        archetype: 'store',
        spritePath: 'images/socket.png',
        description: 'Appliances',
        inventory: [{ itemId: 'refrigerator', priceOverride: 600 }],
      },
      {
        id: 'z_mart',
        name: 'Z-Mart',
        archetype: 'store',
        spritePath: 'images/zmart.png',
        description: 'Discount Store',
        inventory: [{ itemId: 'food_1week', priceOverride: 40 }],
      },
    ],
    items: [
      { id: 'color_tv', name: 'Color TV', basePrice: 400, category: 'appliance' },
      { id: 'refrigerator', name: 'Refrigerator', basePrice: 600, category: 'appliance' },
      { id: 'food_1week', name: 'Food (1 Week)', basePrice: 55, category: 'food' },
      { id: 'business_suit', name: 'Business Suit', basePrice: 250, category: 'clothes' },
    ],
    jobs: [
      {
        id: 'factory_janitor',
        title: 'Janitor',
        locationId: 'factory',
        baseWage: 7,
        requirements: { experience: 0, dependability: 0, degrees: [], uniform: 'casual' },
      },
      {
        id: 'bm_clerk',
        title: 'Clerk',
        locationId: 'blacks_market',
        baseWage: 6,
        requirements: { experience: 0, dependability: 0, degrees: [], uniform: 'casual' },
      },
    ],
    education: [
      {
        id: 'trade_school',
        name: 'Trade School',
        baseTuitionFee: 50,
        lessonsRequired: 10,
        prerequisites: [],
      },
    ],
    housing: [
      { id: 'low_cost', name: 'Low-Cost Housing', baseRent: 325, homeNodeId: 'node_rent' },
      { id: 'security', name: 'Security Apartment', baseRent: 475, homeNodeId: 'node_sec' },
    ],
  } as any;
}

function expectEscapeCaptured(onClose: ReturnType<typeof vi.fn>, shouldClose = true) {
  const bubbleListener = vi.fn();
  window.addEventListener('keydown', bubbleListener);
  try {
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(bubbleListener).not.toHaveBeenCalled();
    if (shouldClose) {
      expect(onClose).toHaveBeenCalledTimes(1);
    } else {
      expect(onClose).not.toHaveBeenCalled();
    }
  } finally {
    window.removeEventListener('keydown', bubbleListener);
  }
}

describe('Authentic building smoke & keyboard tests', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('AuthenticPawnShop renders talker, navigates sub-mode with keys, and captures Escape per level', () => {
    const campaign = buildAuthenticCampaign();
    const player = createTestPlayer({
      money: 500,
      hoursRemaining: 10,
      inventory: {
        ...createTestPlayer().inventory,
        appliances: [{ id: 'color_tv', purchasePrice: 400, purchaseSource: 'socket_city' }],
      },
    });
    const onClose = vi.fn();
    const onAction = vi.fn();

    render(
      <AuthenticPawnShop
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={0}
      />
    );

    expect(screen.getByTestId('pawn-shop-talker').getAttribute('src')).toContain('/talker_floppy/talker_');
    expect(screen.getByTestId('pawn-shop-speech-bubble')).toBeTruthy();

    // Enter pawn sub-mode via keyboard shortcut '1'
    fireEvent.keyDown(window, { key: '1' });
    expect(screen.getByTestId('pawn-item-color_tv')).toBeTruthy();

    // First Escape returns to menu without closing modal, stopping propagation
    expectEscapeCaptured(onClose, false);
    expect(screen.getByTestId('btn-pawn-mode')).toBeTruthy();

    // Second Escape closes the building modal, stopping propagation
    expectEscapeCaptured(onClose, true);
  });

  it('AuthenticEmploymentOffice navigates employer view and captures Escape per level', () => {
    const campaign = buildAuthenticCampaign();
    const player = createTestPlayer({ hoursRemaining: 10 });
    const onClose = vi.fn();

    render(
      <AuthenticEmploymentOffice
        player={player}
        onAction={vi.fn()}
        onClose={onClose}
        campaign={campaign}
        economicIndex={0}
      />
    );

    expect(screen.getByTestId('employment-office-talker').getAttribute('src')).toContain('/talker_floppy/talker_');
    fireEvent.click(screen.getByTestId('employer-factory'));
    expect(screen.getByTestId('employment-jobs-container')).toBeTruthy();

    // First Escape returns to employer list without calling onClose
    expectEscapeCaptured(onClose, false);
    expect(screen.getByTestId('employment-employers-container')).toBeTruthy();

    // Second Escape closes the building modal
    expectEscapeCaptured(onClose, true);
  });

  it('AuthenticUniversity uses cdrom talker folder, enrolls/studies via keyboard, and captures Escape', async () => {
    const campaign = buildAuthenticCampaign({ id: '1990_classic_cdrom' });
    const player = createTestPlayer({ money: 200, hoursRemaining: 10, enrolledClasses: {}, enrolledCredits: 0 });
    const onAction = vi.fn();
    const onClose = vi.fn();

    const { rerender } = render(
      <AuthenticUniversity
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={0}
      />
    );

    expect(screen.getByTestId('university-talker').getAttribute('src')).toContain('/talker_cdrom/talker_');
    await act(async () => {
      fireEvent.keyDown(window, { key: 'e' });
    });
    expect(onAction).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.keyDown(window, { key: 'y' });
    });
    expect(onAction).toHaveBeenCalledWith({ type: 'buy_education_credit' });

    // Rerender as enrolled to verify keydown handler reads fresh state without stale closure
    rerender(
      <AuthenticUniversity
        player={{ ...player, enrolledClasses: { trade_school: 0 }, enrolledCredits: 0 }}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={0}
      />
    );
    await act(async () => {
      fireEvent.keyDown(window, { key: 's' });
    });
    expect(onAction).toHaveBeenCalledWith({ type: 'study', degreeId: 'trade_school' });

    expectEscapeCaptured(onClose, true);
  });

  it('AuthenticRentOffice greets when open, handles hotkey 1, and captures Escape', async () => {
    const campaign = buildAuthenticCampaign();
    const player = createTestPlayer({ money: 500, currentRentPrice: 325, rentDebt: 0, rentPaidUntilWeek: 4 });
    const onAction = vi.fn();
    const onClose = vi.fn();

    render(
      <AuthenticRentOffice
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        turn={4}
      />
    );

    expect(screen.getByTestId('rent-office-bg-open')).toBeTruthy();
    expect(screen.getByTestId('rent-office-talker').getAttribute('src')).toContain('/talker_floppy/talker_');
    expect(screen.getByTestId('rent-office-speech-bubble')).toBeTruthy();

    await act(async () => {
      fireEvent.keyDown(window, { key: '1' });
    });
    expect(onAction).toHaveBeenCalledWith({ type: 'rent_transaction' });

    expectEscapeCaptured(onClose, true);
  });

  it('AuthenticBlacksMarket buys via hotkey 1, reacts to fresh money prop, and captures Escape', () => {
    const campaign = buildAuthenticCampaign();
    const onAction = vi.fn();
    const onClose = vi.fn();

    const { rerender } = render(
      <AuthenticBlacksMarket
        player={createTestPlayer({ money: 10 })}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={0}
      />
    );

    expect(screen.getByTestId('blacks-market-talker').getAttribute('src')).toContain('/talker_floppy/talker_');
    fireEvent.keyDown(window, { key: '1' });
    expect(onAction).not.toHaveBeenCalled();

    rerender(
      <AuthenticBlacksMarket
        player={createTestPlayer({ money: 200 })}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={0}
      />
    );
    fireEvent.keyDown(window, { key: '1' });
    expect(onAction).toHaveBeenCalledWith({ type: 'buy', itemId: 'food_1week' });

    expectEscapeCaptured(onClose, true);
  });

  it('AuthenticFactory works shift via hotkey W with punch card timer and captures Escape', () => {
    const campaign = buildAuthenticCampaign();
    const player = createTestPlayer({ currentJobId: 'factory_janitor', hoursRemaining: 10 });
    const onAction = vi.fn();
    const onClose = vi.fn();

    render(
      <AuthenticFactory
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
      />
    );

    expect(screen.getByTestId('factory-talker').getAttribute('src')).toContain('/talker_floppy/talker_');
    fireEvent.keyDown(window, { key: 'w' });
    expect(screen.getByTestId('punch-card-anim')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(onAction).toHaveBeenCalledWith({ type: 'work', jobId: 'factory_janitor' });

    expectEscapeCaptured(onClose, true);
  });

  it('AuthenticQtClothing buys via hotkey 1 and captures Escape', () => {
    const campaign = buildAuthenticCampaign();
    const player = createTestPlayer({ money: 500 });
    const onAction = vi.fn();
    const onClose = vi.fn();

    render(
      <AuthenticQtClothing
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={0}
      />
    );

    expect(screen.getByTestId('qt-clothing-talker').getAttribute('src')).toContain('/talker_floppy/talker_');
    fireEvent.keyDown(window, { key: '1' });
    expect(onAction).toHaveBeenCalledWith({ type: 'buy', itemId: 'business_suit' });

    expectEscapeCaptured(onClose, true);
  });

  it('AuthenticSocketCity buys via hotkey 1 and captures Escape', () => {
    const campaign = buildAuthenticCampaign();
    const player = createTestPlayer({ money: 1000 });
    const onAction = vi.fn();
    const onClose = vi.fn();

    render(
      <AuthenticSocketCity
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={0}
      />
    );

    expect(screen.getByTestId('socket-city-talker').getAttribute('src')).toContain('/talker_floppy/talker_');
    fireEvent.keyDown(window, { key: '1' });
    expect(onAction).toHaveBeenCalledWith({ type: 'buy', itemId: 'refrigerator' });

    expectEscapeCaptured(onClose, true);
  });

  it('AuthenticZMart buys via hotkey 1 and captures Escape', () => {
    const campaign = buildAuthenticCampaign();
    const player = createTestPlayer({ money: 200 });
    const onAction = vi.fn();
    const onClose = vi.fn();

    render(
      <AuthenticZMart
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={0}
        turn={1}
      />
    );

    expect(screen.getByTestId('z-mart-talker').getAttribute('src')).toContain('/talker_floppy/talker_');
    fireEvent.keyDown(window, { key: '1' });
    expect(onAction).toHaveBeenCalledWith({ type: 'buy', itemId: 'food_1week' });

    expectEscapeCaptured(onClose, true);
  });

  it('cleans up pending anim/speech timers on unmount without firing onAction', () => {
    const campaign = buildAuthenticCampaign();
    const player = createTestPlayer({ currentJobId: 'factory_janitor', hoursRemaining: 10 });
    const onAction = vi.fn();

    const { unmount } = render(
      <AuthenticFactory
        player={player}
        onAction={onAction}
        onClose={vi.fn()}
        campaign={campaign}
      />
    );

    fireEvent.keyDown(window, { key: 'w' });
    unmount();

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onAction).not.toHaveBeenCalled();
  });
});
