import { useState } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { CampaignBundle } from '../../../engine/dataLoader';
import type { PlayerState } from '../../../engine/gameState';
import { Sprite } from '../../authentic/AuthenticWindow';

interface LogEntry { key: string; params?: Record<string, unknown> }

/** Text 108. The clerk of the place says these; a normal shift passes in silence. */
const NOT_DRESSED = 'You are not properly dressed for work!';
const FIRED = "You have missed too much work! You're fired!";
const WARNING = "Your work habits better pick up soon or you're fired!";
const NO_TIME = 'No time is left to work.';

/** What the clerk has to say about a shift, or undefined when there is nothing to say. */
export function describeShift(
  result: LogEntry | LogEntry[] | null | undefined | void,
  isRentOffice = false
): string | undefined {
  const logs = !result ? [] : Array.isArray(result) ? result : [result];
  const find = (key: string) => logs.find(log => log?.key === key);

  if (find('action.job.needClothes')) return NOT_DRESSED;
  if (find('action.job.fired')) return FIRED;
  if (find('action.error.cannotWork') || find('action.error.notEnoughTime')) return NO_TIME;

  const lines: string[] = [];
  if (find('action.job.warning')) lines.push(WARNING);
  const garnished = find('action.job.garnished');
  if (garnished) {
    const amount = garnished.params?.amount;
    lines.push(isRentOffice ? `I'm sorry. I had to garnish $${amount}.` : `Your Landlord garnished $${amount}.`);
  }
  return lines.length > 0 ? lines.join('\n') : undefined;
}

interface UseAuthenticWorkOptions {
  player: PlayerState;
  campaign: CampaignBundle;
  buildingId: string;
  onAction: (action: ControllerAction) => unknown;
  triggerSpeech: (text: string, durationMs?: number) => void;
  addAnimTimer: (fn: () => void, ms: number) => void;
}

/** The time clock: it stamps the card, the engine works out the shift, and the clerk comments on it. */
export function useAuthenticWork({ player, campaign, buildingId, onAction, triggerSpeech, addAnimTimer }: UseAuthenticWorkOptions) {
  const [clockCel, setClockCel] = useState<number | null>(null);
  const job = campaign.jobs.find(j => j.id === player.currentJobId && j.locationId === buildingId);

  const work = () => {
    if (!job) return;
    if ((player.hoursRemaining ?? 0) <= 0) {
      triggerSpeech(NO_TIME, 2800);
      return;
    }
    setClockCel(0);
    [1, 2, 3].forEach(cel => addAnimTimer(() => setClockCel(cel), cel * 120));
    addAnimTimer(async () => {
      setClockCel(0);
      const result = await onAction({ type: 'work', jobId: job.id }) as LogEntry | LogEntry[] | undefined;
      const line = describeShift(result, buildingId === 'apartment_complex');
      if (line) triggerSpeech(line, 3200);
    }, 480);
  };

  return { job, clockCel, work, hideClock: () => setClockCel(null) };
}

interface TimeClockProps {
  cel: number | null;
  left: number;
  top: number;
  testId?: string;
}

/** The original's time clock (view 750). It stays in the window after the first shift. */
export function TimeClock({ cel, left, top, testId = 'punch-card-anim' }: TimeClockProps) {
  if (cel === null) return null;
  return (
    <Sprite testId={testId} src={`punch_card/punch_${cel}.png`} alt="Time clock" left={left} top={top} width={68} height={55} zIndex={6} />
  );
}
