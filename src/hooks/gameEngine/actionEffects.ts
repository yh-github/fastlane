import type { ReactNode } from 'react';
import type { ControllerAction } from '../../engine/gameController';
import type { GameEvent, PlayerState } from '../../engine/gameState';
import type { AnimationSettings } from './statDiffTracker';
import type { StreetRobbery } from '../../engine/buildingExit';

export type TriggerAnim = (type: 'item' | 'emoji' | 'text', content: ReactNode, options?: any) => void;

const MISTAKE_KEYS = new Set([
  'action.job.mistake',
  'action.education.mistake',
  'action.education.failedCourse',
  'action.job.firedMistakes',
  'action.rent.renegotiateMistake',
]);

function getActionSourceId(action: ControllerAction): string | undefined {
  if (action.type === 'study') return `study-${action.degreeId}`;
  if (action.type === 'work') return action.mode ? `work-mode-${action.mode}` : `work-${action.jobId}`;
  return undefined;
}

export function asLogArray(actionLog: GameEvent | GameEvent[] | undefined): GameEvent[] {
  if (!actionLog) return [];
  return Array.isArray(actionLog) ? actionLog : [actionLog];
}

/** Floating text and screen shake for mistakes and breakthroughs. */
export function showOutcomeEffects(
  action: ControllerAction,
  logs: GameEvent[],
  display: AnimationSettings,
  triggerAnim: TriggerAnim,
  triggerScreenShake?: (durationMs?: number) => void
): void {
  const sourceId = getActionSourceId(action);
  for (const { key } of logs) {
    if (MISTAKE_KEYS.has(key)) {
      triggerScreenShake?.(500);
      if (display.enableAnimations) {
        const text = key === 'action.education.failedCourse' ? '❌ COURSE FAILED!' : '💥 MISTAKE!';
        triggerAnim('text', text, { customClass: 'anim-mistake', sourceId });
      }
    } else if (key.startsWith('action.job.innovateCap') && display.enableAnimations) {
      triggerAnim('text', '💡 INNOVATION!', { customClass: 'anim-breakthrough', sourceId });
    }
  }
}

/** A new appliance drops into the inventory button. */
export function showPurchaseEffects(
  action: ControllerAction,
  before: PlayerState,
  after: PlayerState,
  display: AnimationSettings,
  triggerAnim: TriggerAnim
): void {
  const gotAppliance = after.inventory.appliances.length > before.inventory.appliances.length;
  if (action.type === 'buy' && gotAppliance && display.enableAnimations) {
    triggerAnim('item', '📦', { targetId: 'btn-inventory' });
  }
}

export function showRobberyEffects(robbery: StreetRobbery, display: AnimationSettings, triggerAnim: TriggerAnim): void {
  if (!display.enableAnimations) return;
  triggerAnim('text', `-${robbery.lostAmount} 💸`, { sourceId: 'stat-money', customClass: 'anim-negative' });
  for (const { stat, diff } of robbery.modifications) {
    if (diff >= 0) continue;
    if (stat === 'mental') triggerAnim('text', `${diff} 🧠`, { targetId: 'stat-mental', customClass: 'anim-negative' });
    if (stat === 'happiness') triggerAnim('text', `${diff} 😊`, { targetId: 'stat-happiness', customClass: 'anim-negative' });
  }
}
