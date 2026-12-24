import type { CampaignBundle } from './dataLoader';
import { calcLiquidAssets } from './economyEngine';
import type { GameState, PlayerState } from './gameState';
import { calcCareerProgress, calcEducationProgress, calcWealthProgress, calcWellbeingScore } from './statMath';

/** How far a player is towards one goal, on the 0-100 scale the goals are set in. */
export function getGoalProgress(stat: string, player: PlayerState, state: GameState, campaign: CampaignBundle): number {
  switch (stat) {
    case 'wealth': {
      const hasEarnedIncome = player.hasEarnedIncome ?? (state.turn > 1 || !!player.turnFlags?.hasWorked);
      const assets = calcLiquidAssets(player, campaign, state.economicIndex, state.turn, state.economySimulation, state.rules);
      return calcWealthProgress(assets, hasEarnedIncome);
    }
    case 'education':
      return calcEducationProgress(player.degrees.length, state.rules);
    case 'career':
      return calcCareerProgress(player.dependability, player.currentJobId !== null, {
        job: player.currentJobId ? campaign.jobs.find(j => j.id === player.currentJobId) : null,
        allJobs: campaign.jobs,
        raisesAtCurrentJob: player.raisesAtCurrentJob,
        rules: state.rules,
        statRules: campaign.config.statRules,
      });
    case 'happiness':
      return player.happiness;
    case 'lifestyle':
      return player.lifestyle || 0;
    case 'wellbeing':
      return calcWellbeingScore(player.physicalCondition ?? 0, player.mentalCondition ?? 0);
    default:
      return (player as any)[stat] || 0;
  }
}
