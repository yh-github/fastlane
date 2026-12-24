import type { ControllerAction } from '../../../engine/gameController';
import type { PlayerState } from '../../../engine/gameState';
import type { CampaignBundle } from '../../../engine/dataLoader';
import { AuthenticButton, AuthenticSpeechBubble, AuthenticWindow, Sprite, useAuthenticKeys } from '../../authentic/AuthenticWindow';
import { sierraLines } from '../../authentic/sierraText';
import { useAuthenticBuilding } from './useAuthenticBuilding';
import { TimeClock, useAuthenticWork } from './useAuthenticWork';

const FOLDER = 'buildings/factory';
const GREETINGS = sierraLines('205', 0, 7);

interface AuthenticFactoryProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => unknown;
  onClose: () => void;
  campaign: CampaignBundle;
}

/** Script 205, views 705 and 355. */
export function AuthenticFactory({ player, onAction, onClose, campaign }: AuthenticFactoryProps) {
  const {
    activeSpeech, talkerCel, talkerFolder, triggerSpeech, clearSpeech, addAnimTimer
  } = useAuthenticBuilding({ isCdrom: campaign.id === '1990_classic_cdrom', greetings: GREETINGS });
  const { job, clockCel, work } = useAuthenticWork({
    player, campaign, buildingId: 'factory', onAction, triggerSpeech, addAnimTimer
  });

  useAuthenticKeys(event => {
    const key = event.key.toUpperCase();
    if (key === 'ESCAPE' || key === 'D') {
      event.preventDefault();
      if (key === 'ESCAPE') event.stopImmediatePropagation();
      onClose();
    } else if (key === 'W' && job) {
      event.preventDefault();
      work();
    }
  });

  return (
    <AuthenticWindow testId="authentic-factory">
      <Sprite src={`${FOLDER}/bg.png`} left={0} top={0} width={183} height={112} />
      <Sprite
        testId="factory-talker"
        src={`${FOLDER}/${talkerFolder}/talker_${talkerCel}.png`}
        alt="Foreman"
        left={18}
        top={40}
        width={68}
        height={55}
        zIndex={3}
      />
      <TimeClock cel={clockCel} left={96} top={40} />
      {job && <AuthenticButton testId="btn-factory-work" name="work" left={75} onClick={work} label="Work" title="Work shift (W)" />}
      <AuthenticButton testId="btn-factory-done" name="done" left={143} onClick={onClose} label="Done" title="Done / Exit (Esc / D)" />
      {activeSpeech && (
        <AuthenticSpeechBubble testId="factory-speech-bubble" speaker="left" speakerTop={40} onClick={clearSpeech}>{activeSpeech}</AuthenticSpeechBubble>
      )}
    </AuthenticWindow>
  );
}
