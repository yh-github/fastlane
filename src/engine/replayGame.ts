import type { GameState } from './gameState';
import type { CampaignBundle } from './dataLoader';
import type { ReplayData } from './replayTypes';
import { processControllerAction } from './gameController';

/**
 * Play a recorded session again from its starting state. The random generator is
 * part of the state, so the same actions reproduce the same game exactly.
 */
export function replayGame(replay: Pick<ReplayData, 'startingState' | 'steps'>, campaign: CampaignBundle): GameState {
  let state = replay.startingState;
  let insideBuilding = false;
  for (const step of replay.steps) {
    const result = processControllerAction(state, campaign, step.playerIndex ?? 0, insideBuilding, step.action);
    state = result.state;
    insideBuilding = result.insideBuilding;
  }
  return state;
}
