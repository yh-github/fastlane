import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkMode, WorkShiftOption, WorkShiftSummary } from '../../../engine/jobEngine';
import { ActionReasonModal } from '../ActionReasonModal';
import { WorkCardHelpModal } from './WorkCardHelpModal';
import { explainLockedMode, type LockedReason, type WorkViewProps } from './workShift';

/** The dialogs of a work view: the guide to a mode, and why a mode is locked. */
export function useWorkDialogs({ player, job, campaign, summary }: Pick<WorkViewProps, 'player' | 'job' | 'campaign'> & {
  summary: WorkShiftSummary;
}) {
  const { t } = useTranslation();
  const [helpMode, setHelpMode] = useState<WorkMode | null>(null);
  const [lockedReason, setLockedReason] = useState<LockedReason | null>(null);

  const dialogs = (
    <>
      {helpMode && (
        <WorkCardHelpModal
          mode={helpMode}
          job={job}
          player={player}
          campaign={campaign}
          summary={summary}
          onClose={() => setHelpMode(null)}
        />
      )}
      {lockedReason && <ActionReasonModal {...lockedReason} onClose={() => setLockedReason(null)} />}
    </>
  );

  return {
    dialogs,
    showHelp: setHelpMode,
    explainLocked: (mode: WorkShiftOption) => setLockedReason(explainLockedMode(mode, job, player, t)),
  };
}
