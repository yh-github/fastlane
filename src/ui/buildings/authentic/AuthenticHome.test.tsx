// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { AuthenticHome } from './AuthenticHome';
import { createMockCampaign, createTestPlayer } from '../../../engine/testFactories';

describe('AuthenticHome', () => {
  it('enforces campaign timeRules.relaxCost instead of a stale relaxSessionCost field', () => {
    const campaign = createMockCampaign({
      config: {
        timeRules: { relaxCost: 6 },
      },
    });
    const onAction = vi.fn();
    const onClose = vi.fn();

    // 4 hours < relaxCost (6): pressing R must NOT dispatch relax
    const lowHoursPlayer = createTestPlayer({ hoursRemaining: 4 });
    const { rerender } = render(
      <AuthenticHome
        player={lowHoursPlayer}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
      />
    );
    fireEvent.keyDown(window, { key: 'r' });
    expect(onAction).not.toHaveBeenCalled();

    // 6 hours == relaxCost (6): pressing R MUST dispatch relax
    const enoughHoursPlayer = createTestPlayer({ hoursRemaining: 6 });
    rerender(
      <AuthenticHome
        player={enoughHoursPlayer}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
      />
    );
    fireEvent.keyDown(window, { key: 'r' });
    expect(onAction).toHaveBeenCalledWith({ type: 'relax' });
  });

  it('captures Escape and stops immediate propagation to bubble listeners', () => {
    const campaign = createMockCampaign({
      config: { timeRules: { relaxCost: 6 } },
    });
    const onClose = vi.fn();
    const bubbleListener = vi.fn();
    window.addEventListener('keydown', bubbleListener);

    try {
      render(
        <AuthenticHome
          player={createTestPlayer({ hoursRemaining: 10 })}
          onAction={vi.fn()}
          onClose={onClose}
          campaign={campaign}
        />
      );
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(bubbleListener).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('keydown', bubbleListener);
    }
  });
});
