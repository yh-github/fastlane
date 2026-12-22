import type { PlayerState } from '../../engine/gameState';
import type { ControllerAction } from '../../engine/gameController';

export interface InteractionProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => Promise<any> | any;
}
