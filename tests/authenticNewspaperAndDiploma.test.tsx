import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '../src/i18n';
import { AuthenticNewspaperModal } from '../src/ui/authentic/AuthenticNewspaperModal';
import { AuthenticDiplomaModal } from '../src/ui/authentic/AuthenticDiplomaModal';

afterEach(() => vi.useRealTimers());

describe('AuthenticNewspaperModal (Script 215)', () => {
  it('spins onto the screen, then shows the original headline until Done is pressed', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(<AuthenticNewspaperModal headline={{ key: 'newspaper.stocks.silver_up' }} onClose={onClose} />);
    expect(screen.getByTestId('newspaper-spinning-anim')).toBeInTheDocument();

    for (let cel = 0; cel < 6; cel++) act(() => { vi.advanceTimersByTime(70); });

    expect(screen.getByAltText('Daily News')).toHaveAttribute('src', '/assets/authentic/newspaper/bg_newspaper.png');
    expect(screen.getByTestId('newspaper-headline').textContent).toMatch(/silver/i);
    expect(screen.queryByTestId('market-watch-column')).toBeNull();

    fireEvent.click(screen.getByTestId('newspaper-done-btn'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('has different headlines for robberies at home and in the street', () => {
    const headlineOf = (isApartmentRobbery: boolean) => {
      const { unmount } = render(
        <AuthenticNewspaperModal headline={{ key: 'newspaper.robbery' }} isApartmentRobbery={isApartmentRobbery} onClose={vi.fn()} />
      );
      fireEvent.click(screen.getByTestId('authentic-newspaper-modal'));
      const text = screen.getByTestId('newspaper-headline').textContent;
      unmount();
      return text;
    };
    expect(headlineOf(true)).not.toBe(headlineOf(false));
  });

  it('shows the market watch of later editions', () => {
    const stockTip = { symbol: 'GOLD', action: 'buy', headlineKey: 'Gold looks good', detailKey: '' } as const;
    render(<AuthenticNewspaperModal headline={{ key: 'newspaper.boom', stockTip } as any} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId('authentic-newspaper-modal'));
    expect(screen.getByTestId('market-watch-column')).toHaveTextContent('Market Watch - BUYGold looks good');
  });
});

describe('AuthenticDiplomaModal (Script 230)', () => {
  it('unrolls the scroll, then names the degree', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(<AuthenticDiplomaModal degreeName="Electronics" onClose={onClose} />);
    expect(screen.getByTestId('diploma-scroll-img')).toHaveAttribute('src', '/assets/authentic/diploma/scroll/scroll_0.png');
    expect(screen.queryByTestId('diploma-text-overlay')).toBeNull();

    for (let cel = 0; cel < 4; cel++) act(() => { vi.advanceTimersByTime(60); });

    expect(screen.getByTestId('diploma-text-overlay')).toHaveTextContent('Electronics');
    fireEvent.click(screen.getByTestId('diploma-done-btn'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('unrolls at once on the first key and closes on the second', () => {
    const onClose = vi.fn();
    render(<AuthenticDiplomaModal degreeName="Research" onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('diploma-text-overlay')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
