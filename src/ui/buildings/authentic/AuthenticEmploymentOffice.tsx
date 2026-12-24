import { useState } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { PlayerState, GameRules } from '../../../engine/gameState';
import type { CampaignBundle } from '../../../engine/dataLoader';
import { quoteWage } from '../../../engine/quotes';
import { canAffordAction } from '../../../engine/timeManager';
import {
  AuthenticButton, AuthenticListLine, AuthenticSpeechBubble, AuthenticWindow, Sprite, useAuthenticKeys
} from '../../authentic/AuthenticWindow';
import { listStyle } from '../../authentic/sierraStyle';
import { EMPLOYMENT_OFFICE_DIALOGUE as LINES, placeEmployers } from './employmentOfficeData';
import { useAuthenticBuilding } from './useAuthenticBuilding';

const FOLDER = 'buildings/employment_office';
const COLORS = { color: '#000000', shadow: '#58a070' };
const JOB_COLORS = { color: '#000000', shadow: '#b89868' };
const JOB_WIDTH = 128;

/** The engine's reasons in the words of the agency. */
const REASONS: [pattern: RegExp, line: string][] = [
  [/education|degree/i, 'Not enough Education'],
  [/experience/i, 'Not enough Experience.'],
  [/history|dependability/i, 'Poor work History.'],
];

const ANSWERS: Record<string, string> = {
  'action.job.gotJob': LINES.gotJob,
  'action.job.raiseSuccess': LINES.gotRaise,
  'action.job.raiseSame': LINES.askedForSame,
  'action.job.raiseLess': LINES.askedForLess,
  'action.job.noOpenings': LINES.rejected + LINES.noOpenings,
  'action.job.noOpeningsProbation': LINES.rejected + LINES.noOpenings,
  'action.error.notEnoughTimeInterview': LINES.closing,
};

function describeAnswer(log: { key?: string; params?: { reasons?: string } } | undefined): string {
  if (log?.key !== 'action.job.rejected') return ANSWERS[log?.key ?? ''] ?? LINES.raiseDenied;
  const given = log.params?.reasons ?? '';
  const reasons = REASONS.filter(([pattern]) => pattern.test(given)).map(([, line]) => line);
  return LINES.rejected + (reasons.length > 0 ? reasons.join('\n') : given);
}

interface AuthenticEmploymentOfficeProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => any;
  onClose: () => void;
  campaign: CampaignBundle;
  economicIndex?: number;
  rules?: GameRules;
}

/** Script 206 and, for each employer's jobs, 216-224. Views 706 and 356. */
export function AuthenticEmploymentOffice({
  player, onAction, onClose, campaign, economicIndex = 0, rules
}: AuthenticEmploymentOfficeProps) {
  const { activeSpeech, talkerCel, talkerFolder, triggerSpeech, clearSpeech } = useAuthenticBuilding({
    isCdrom: campaign.id === '1990_classic_cdrom',
    greetings: LINES.greetings,
  });
  const [employerId, setEmployerId] = useState<string | null>(null);

  const employers = placeEmployers(campaign.buildings.filter(b => campaign.jobs.some(j => j.locationId === b.id)));
  const employer = employers.find(e => e.buildingId === employerId);
  const jobs = campaign.jobs
    .filter(job => job.locationId === employerId)
    .sort((a, b) => a.baseWage - b.baseWage || a.requirements.experience - b.requirements.experience);

  const apply = async (jobId: string) => {
    setEmployerId(null);
    // The 1990 scripts hear anyone who still has time; the other editions want the full interview
    if (!canAffordAction(player, campaign.config?.timeRules?.jobApplicationCost ?? 4, !rules?.exactSierraRules)) {
      triggerSpeech(LINES.closing);
      return;
    }
    const result = await onAction({ type: 'apply', jobId });
    const log = result?.actionLog ?? result;
    triggerSpeech(describeAnswer(Array.isArray(log) ? log[0] : log), 4000);
  };

  const goBack = () => {
    if (employer) setEmployerId(null);
    else onClose();
  };

  useAuthenticKeys(event => {
    const key = event.key.toUpperCase();
    const index = Number(key) - 1;
    if (key === 'ESCAPE' || key === 'D') {
      event.preventDefault();
      if (key === 'ESCAPE') event.stopImmediatePropagation();
      goBack();
    } else if (employer && jobs[index]) {
      event.preventDefault();
      apply(jobs[index].id);
    } else if (!employer && employers[index]) {
      event.preventDefault();
      setEmployerId(employers[index].buildingId);
    }
  });

  return (
    <AuthenticWindow testId="authentic-employment-office">
      <Sprite src={`${FOLDER}/${employer ? 'bg_jobs' : 'bg'}.png`} left={0} top={0} width={183} height={112} />
      {employer ? (
        <div data-testid="employment-jobs-container">
          <span
            data-testid="employment-jobs-header"
            style={{ ...listStyle(JOB_COLORS), position: 'absolute', left: `${employer.jobs.titleLeft}px`, top: `${employer.jobs.titleTop}px` }}
          >
            {employer.jobs.title}
          </span>
          {jobs.map((job, i) => (
            <AuthenticListLine
              key={job.id}
              testId={`job-${job.id}`}
              left={25}
              top={employer.jobs.top + i * employer.jobs.step}
              width={JOB_WIDTH}
              label={job.title}
              leader="space"
              price={`$${quoteWage(job, { campaign, rules, economicIndex })} Hr.`}
              colors={JOB_COLORS}
              onClick={() => apply(job.id)}
            />
          ))}
        </div>
      ) : (
        <div data-testid="employment-employers-container">
          <Sprite
            testId="employment-office-talker"
            src={`${FOLDER}/${talkerFolder}/talker_${talkerCel}.png`}
            alt="Agent"
            left={115}
            top={17}
            width={68}
            height={55}
            zIndex={3}
          />
          {employers.map(({ buildingId, label, left, top }) => (
            <AuthenticListLine
              key={buildingId}
              testId={`employer-${buildingId}`}
              left={left}
              top={top}
              label={label}
              colors={COLORS}
              onClick={() => setEmployerId(buildingId)}
            />
          ))}
        </div>
      )}
      <AuthenticButton
        testId="btn-employment-done"
        name="done"
        left={143}
        onClick={goBack}
        label="Done"
        title={employer ? 'Back to Employers List (Esc / D)' : 'Done / Exit (Esc / D)'}
      />
      {activeSpeech && !employer && (
        <AuthenticSpeechBubble
          testId="employment-speech-bubble"
          speaker="right"
          speakerTop={17}
          isWide={activeSpeech.startsWith(LINES.rejected)}
          onClick={clearSpeech}
        >
          {activeSpeech}
        </AuthenticSpeechBubble>
      )}
    </AuthenticWindow>
  );
}
