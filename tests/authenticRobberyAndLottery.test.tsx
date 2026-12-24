import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '../src/i18n';
import { AuthenticStreetRobberyModal } from '../src/ui/authentic/AuthenticStreetRobberyModal';
import { AuthenticTurnNotices } from '../src/ui/authentic/AuthenticTurnNotices';
import { createTestPlayer } from '../src/engine/testFactories';

afterEach(() => vi.useRealTimers());

const willy = () => screen.getByTestId('willy-sprite');

describe('AuthenticStreetRobberyModal (Script 114)', () => {
  it.each([['bank', '6_0'], ['blacks_market', '7_0']])('Willy holds up the player at %s, runs, and makes the news', (location, aiming) => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(<AuthenticStreetRobberyModal location={location} onClose={onClose} />);

    act(() => { vi.advanceTimersByTime(3000); });
    expect(willy()).toHaveAttribute('src', `/assets/authentic/willy/${aiming}.png`);

    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.queryByTestId('willy-sprite')).toBeNull();
    expect(screen.getByTestId('authentic-newspaper-modal')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('can be skipped with a click', () => {
    const onClose = vi.fn();
    render(<AuthenticStreetRobberyModal location="bank" onClose={onClose} />);
    fireEvent.click(screen.getByTestId('authentic-street-robbery'));
    fireEvent.click(screen.getByTestId('authentic-newspaper-modal'));
    fireEvent.click(screen.getByTestId('newspaper-done-btn'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('AuthenticTurnNotices (Scripts 111 and 116)', () => {
  const player = createTestPlayer({ name: 'Pat', currentWage: 7 });

  it('shows one notice at a time', () => {
    const onComplete = vi.fn();
    render(
      <AuthenticTurnNotices
        player={player} onComplete={onComplete}
        events={[{ key: 'events.starvation' }, { key: 'events.marketCrash.wageCut' }]}
      />
    );
    expect(screen.getByTestId('turn-notice').querySelector('img')).toHaveAttribute('src', '/assets/authentic/notices/starvation.png');

    fireEvent.click(screen.getByTestId('turn-events-overlay'));
    expect(screen.getByTestId('turn-notice')).toHaveTextContent('Pat$7 an hour');
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: ' ' });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('rains money on a lottery winner', () => {
    render(<AuthenticTurnNotices player={player} onComplete={vi.fn()} events={[{ key: 'events.lottery', params: { amount: 200 } }]} />);
    expect(screen.getAllByTestId('lottery-bill')).toHaveLength(7);
    expect(screen.getByTestId('turn-notice')).toHaveTextContent('Pat200');
  });

  it('sends an ambulance to the sick', () => {
    render(<AuthenticTurnNotices player={player} onComplete={vi.fn()} events={[{ key: 'events.doctorVisit', params: { cost: 90 } }]} />);
    expect(screen.getByTestId('notice-ambulance')).toBeInTheDocument();
    expect(screen.getByTestId('turn-notice')).toHaveTextContent('$90');
  });

  it('still tells about events the original did not have', () => {
    render(<AuthenticTurnNotices player={player} onComplete={vi.fn()} events={[{ key: 'Something new' }]} />);
    expect(screen.getByTestId('turn-notice')).toHaveTextContent('Something new');
  });
});
