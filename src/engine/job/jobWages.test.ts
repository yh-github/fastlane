import { describe, it, expect } from 'vitest';
import { calcShiftPay } from './jobWages';
import { workShift } from '../jobEngine';
import { createMockCampaign, createTestPlayer } from '../testFactories';

describe('calcShiftPay', () => {
  it('pays 8 hours of wage for a full shift', () => {
    expect(calcShiftPay(10, 6, 6)).toBe(80);
  });

  it('prorates a partial shift and applies the multiplier before rounding', () => {
    expect(calcShiftPay(10, 3, 6)).toBe(40);
    expect(calcShiftPay(7, 6, 6, 1.15)).toBe(64);
  });

  it.each([60, 3])('quotes exactly what the engine pays with %i hours left', (hoursRemaining) => {
    const campaign = createMockCampaign();
    const job = campaign.jobs[0];
    const player = createTestPlayer({ currentJobId: job.id, currentWage: 7, hoursRemaining, dependability: 50 });
    const result = workShift(player, job, 6, campaign.config.gameRules, campaign.config.statRules);
    expect(result.success).toBe(true);
    expect(result.wagesEarned).toBe(calcShiftPay(7, Math.min(6, hoursRemaining), 6));
  });
});
