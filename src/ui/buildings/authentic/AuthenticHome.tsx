import type { ControllerAction } from '../../../engine/gameController';
import type { GameRules, PlayerState } from '../../../engine/gameState';
import type { CampaignBundle, BuildingDef } from '../../../engine/dataLoader';
import { canAffordAction } from '../../../engine/timeManager';
import { AuthenticButton, AuthenticMessage, AuthenticWindow, Sprite, useAuthenticKeys } from '../../authentic/AuthenticWindow';
import { CDROM_CHAIR_TOP, LOW_COST_FURNITURE, NO_TIME_TO_RELAX, SECURITY_POSSESSIONS, type RoomObject } from './homeData';
import { useAuthenticBuilding } from './useAuthenticBuilding';

const FOLDER = 'buildings/home';

interface AuthenticHomeProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => unknown;
  onClose: () => void;
  campaign: CampaignBundle;
  building?: BuildingDef;
  rules?: GameRules;
  /** Everyone else only sees the building from outside. */
  livesHere?: boolean;
}

/** Scripts 200 and 202, views 698, 699, 700 and 702. */
export function AuthenticHome({ player, onAction, onClose, campaign, building, rules, livesHere = true }: AuthenticHomeProps) {
  const isSecurity = ['security', 'security_apartments', 'penthouse'].includes(building?.id ?? player.currentHousingId);
  const { activeSpeech, triggerSpeech, clearSpeech } = useAuthenticBuilding({ enableTalker: false });

  const relax = () => {
    const isExact = Boolean(rules?.exactSierraRules);
    const hasTime = canAffordAction(player, campaign.config.timeRules.relaxCost ?? 6, !isExact);
    // In the 1990 scripts even an attempt without time is some relaxation
    if (hasTime || (isExact && !rules?.fixSierraBugs)) onAction({ type: 'relax' });
    if (!hasTime) triggerSpeech(NO_TIME_TO_RELAX);
  };

  const listRoomObjects = (): RoomObject[] => {
    if (!livesHere) return [];
    if (isSecurity) {
      const owned = [...(player.inventory?.appliances ?? []).map(a => a.id), ...(player.inventory?.books ?? [])];
      return Object.entries(SECURITY_POSSESSIONS).filter(([id]) => owned.includes(id)).map(([, object]) => object);
    }
    const wasBurgled = player.turnEvents?.some(e => e.key.startsWith('events.robbery.apartment'));
    if (wasBurgled) return [];
    if (campaign.id !== '1990_classic_cdrom') return LOW_COST_FURNITURE;
    return LOW_COST_FURNITURE.map(o => (o.picture === 'low_cost_chair' ? { ...o, top: CDROM_CHAIR_TOP } : o));
  };

  useAuthenticKeys(event => {
    const key = event.key.toUpperCase();
    if (key === 'ESCAPE' || key === 'D') {
      event.preventDefault();
      if (key === 'ESCAPE') event.stopImmediatePropagation();
      onClose();
    } else if (key === 'R' && livesHere) {
      event.preventDefault();
      relax();
    }
  });

  const apartment = isSecurity ? 'security' : 'low_cost';
  return (
    <AuthenticWindow testId="authentic-home">
      <Sprite
        testId="home-bg"
        src={`${FOLDER}/${livesHere ? 'bg' : 'outside'}_${apartment}.png`}
        alt={livesHere ? 'Your apartment' : 'The building from outside'}
        left={0}
        top={0}
        width={183}
        height={112}
      />
      {listRoomObjects().map(({ picture, ...place }) => (
        <Sprite key={picture} testId={`home-${picture}`} src={`${FOLDER}/${picture}.png`} {...place} />
      ))}
      {livesHere && <AuthenticButton testId="btn-home-relax" name="relax" left={9} onClick={relax} label="Relax" title="Relax (R)" />}
      <AuthenticButton testId="btn-home-done" name="done" left={143} onClick={onClose} label="Done" title="Done / Exit (Esc / D)" />
      {activeSpeech && <AuthenticMessage testId="home-speech-bubble" onClick={clearSpeech}>{activeSpeech}</AuthenticMessage>}
    </AuthenticWindow>
  );
}
