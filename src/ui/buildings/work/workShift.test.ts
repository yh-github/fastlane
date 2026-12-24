/** What the work views promise must be what the engine then does. */
import type { TFunction } from 'i18next';
import { describe, it, expect } from 'vitest';
import { loadCampaign } from '../../../engine/dataLoader';
import { createInitialGameState, type PlayerState } from '../../../engine/gameState';
import { calcShiftPay, workShiftBase } from '../../../engine/jobEngine';
import { calcTakeHomePay, describeDressCode } from './workShift';

const t = ((_key: string, options: { defaultValue: string }) => options.defaultValue) as unknown as TFunction;
const goals = { wealth: 50, happiness: 50, education: 50, career: 50 };

async function hire(uniform: 'casual' | 'dress' | 'business', change: (player: PlayerState) => void) {
  const campaign = await loadCampaign('1990_classic_floppy');
  const state = createInitialGameState(campaign, [{ name: 'P', isAi: false, goals }], campaign.housing[0].homeNodeId, {}, 7);
  const job = campaign.jobs.find(j => j.requirements.uniform === uniform)!;
  const player = state.players[0];
  Object.assign(player, { currentJobId: job.id, currentWage: 10, dependability: 90 });
  change(player);
  return { player, job, result: workShiftBase(player, job, 6, state.rules, campaign.config.statRules) };
}

describe('dress code', () => {
  const tiers = ['casual', 'dress', 'business'] as const;
  const wardrobes = tiers.flatMap(selected => [0, 1, 2, 3, 4, 5, 6, 7].map(owned => [selected, owned] as const));

  it.each(tiers)('agrees with the engine about %s jobs, whatever is selected and worn out', async uniform => {
    for (const [selected, owned] of wardrobes) {
      const { player, job, result } = await hire(uniform, p => {
        p.inventory.selectedClothes = selected;
        tiers.forEach((tier, i) => { p.inventory[`${tier}ClothesWeeks`] = owned & (1 << i) ? 5 : 0; });
      });
      expect(describeDressCode(player, job, t).isMet, `${selected}, owns ${owned}`).toBe(result.success);
    }
  });
});

describe('take-home pay', () => {
  it.each([0, 7, 1000])('matches what the engine pays with $%i of overdue rent', async rentDebt => {
    const { player, result } = await hire('casual', p => { p.rentDebt = rentDebt; });
    expect(result.success).toBe(true);
    expect(calcTakeHomePay(player, calcShiftPay(player.currentWage, 6, 6))).toBe(result.wagesEarned);
  });
});
