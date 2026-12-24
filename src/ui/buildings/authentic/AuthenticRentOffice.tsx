import { useRef } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { PlayerState, GameRules } from '../../../engine/gameState';
import type { CampaignBundle } from '../../../engine/dataLoader';
import { isRentOfficeOpen } from '../../../engine/buildingRules';
import { quoteApartmentMove, quoteRentAdvance, quoteRentPayment } from '../../../engine/quotes';
import { AuthenticButton, AuthenticListLine, AuthenticWindow, Sprite, useAuthenticKeys } from '../../authentic/AuthenticWindow';
import { pickLine, sierraLine, sierraLines } from '../../authentic/sierraText';
import { useAuthenticBuilding } from './useAuthenticBuilding';
import { TimeClock, useAuthenticWork } from './useAuthenticWork';
import { useQuestion } from './useQuestion';

const FOLDER = 'buildings/rent_office';
const COLORS = { color: '#000000', shadow: '#b8b8b8' };
const GREETINGS = sierraLines('201', 0, 7);
const THANKS = sierraLines('201', 18, 22);
const NOT_ENOUGH_CASH = sierraLine('201', 23);
/** The landlord's answers to someone who keeps asking for more time, from first to last. */
const REFUSALS = [sierraLine('201', 25), ...sierraLines('201', 27, 30)];

/** What the landlord says about each apartment (script 201). */
const APARTMENTS = {
  low_cost: { alreadyHere: sierraLine('201', 32), welcome: sierraLines('201', 13, 17), prepaidLine: 33 },
  security: { alreadyHere: sierraLine('201', 36), welcome: sierraLines('201', 8, 12), prepaidLine: 37 },
};

interface AuthenticRentOfficeProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => any;
  onClose: () => void;
  campaign: CampaignBundle;
  rules?: GameRules;
  turn?: number;
  economicIndex?: number;
}

/** Script 201, views 701, 351 and, for the closed office, 697. */
export function AuthenticRentOffice({
  player, onAction, onClose, campaign, rules, turn = 4, economicIndex = 0
}: AuthenticRentOfficeProps) {
  const isOpen = isRentOfficeOpen(player, turn, campaign, rules);
  const {
    activeSpeech, talkerCel, talkerFolder, triggerSpeech, clearSpeech, addAnimTimer
  } = useAuthenticBuilding({
    isCdrom: campaign.id === '1990_classic_cdrom',
    greetings: isOpen ? GREETINGS : undefined,
  });
  const { job, clockCel, work } = useAuthenticWork({
    player, campaign, buildingId: 'apartment_complex', onAction, triggerSpeech, addAnimTimer
  });
  const { ask, handleQuestionKey, renderSpeech } = useQuestion();
  const refusals = useRef(0);

  const debt = player.rentDebt ?? 0;
  const payDebt = () => pay({ type: 'rent_transaction' }, sierraLine('201', 38));
  const payRent = () => pay(debt > 0 ? { type: 'pay_rent_advance' } : { type: 'rent_transaction' }, pickLine(THANKS));

  const pay = async (action: ControllerAction, thanks: string) => {
    const log = firstLog(await onAction(action));
    triggerSpeech(log?.key?.startsWith('action.error.') ? NOT_ENOUGH_CASH : thanks);
  };

  const askForTime = async () => {
    const log = firstLog(await onAction({ type: 'ask_rent_extension' }));
    if (log?.key === 'rentOffice.notNeeded') {
      triggerSpeech(sierraLine('201', 31));
    } else if (log?.key === 'action.rent.extensionApproved') {
      triggerSpeech(sierraLine('201', 24));
    } else if (player.rentExtensionActive) {
      triggerSpeech(sierraLine('201', 26));
    } else {
      // The engine says "already" to someone who was refused earlier this week
      if (log?.key === 'action.rent.alreadyGranted') refusals.current = Math.max(1, refusals.current);
      triggerSpeech(REFUSALS[Math.min(refusals.current, REFUSALS.length - 1)]);
      refusals.current += 1;
    }
  };

  const move = async (housingId: keyof typeof APARTMENTS) => {
    const log = firstLog(await onAction({ type: 'move_apartment', housingId }));
    triggerSpeech(log?.key?.startsWith('action.error.') ? NOT_ENOUGH_CASH : pickLine(APARTMENTS[housingId].welcome));
  };

  const askToMove = (housingId: keyof typeof APARTMENTS) => {
    const { alreadyHere, prepaidLine } = APARTMENTS[housingId];
    const rent = apartmentRent(housingId);
    if (player.currentHousingId === housingId) {
      triggerSpeech(alreadyHere);
    } else if (rent !== undefined && player.money < rent) {
      triggerSpeech(NOT_ENOUGH_CASH);
    } else if (player.rentPaidUntilWeek > turn) {
      ask({
        text: sierraLine('201', prepaidLine, player.rentPaidUntilWeek - turn),
        slug: 'move',
        onYes: () => move(housingId),
        onNo: () => triggerSpeech(sierraLine('201', 35)),
      });
    } else {
      move(housingId);
    }
  };

  const apartmentRent = (housingId: string): number | undefined => {
    const housing = campaign.housing.find(h => h.id === housingId);
    return housing && quoteApartmentMove(player, housing, { campaign, rules, economicIndex }).total;
  };
  const priceTag = (amount: number | undefined) => (amount === undefined ? '' : `$${amount}`);

  useAuthenticKeys(event => {
    if (handleQuestionKey(event)) return;
    const key = event.key.toUpperCase();
    const choices: Record<string, () => void> = {
      1: payRent,
      2: askForTime,
      3: () => askToMove('low_cost'),
      4: () => askToMove('security'),
      5: () => { if (debt > 0) payDebt(); },
    };
    if (key === 'ESCAPE' || key === 'D') {
      event.preventDefault();
      if (key === 'ESCAPE') event.stopImmediatePropagation();
      onClose();
    } else if (key === 'W' && job) {
      event.preventDefault();
      work();
    } else if (isOpen && choices[key]) {
      event.preventDefault();
      choices[key]();
    }
  });

  const isStaffed = isOpen || Boolean(job);
  const line = { left: 20, colors: COLORS };

  return (
    <AuthenticWindow testId="authentic-rent-office">
      <Sprite
        testId={isStaffed ? 'rent-office-bg-open' : 'rent-office-bg-closed'}
        src={`${FOLDER}/${isStaffed ? 'wall' : 'bg_closed'}.png`}
        alt={isStaffed ? '' : 'The rent office is closed'}
        left={0}
        top={0}
        width={183}
        height={112}
      />
      {isStaffed && (
        <>
          {isOpen
            ? <Sprite src={`${FOLDER}/title_long.png`} alt="Rent Office" left={0} top={0} width={116} height={16} />
            : <Sprite src={`${FOLDER}/title_short.png`} alt="Rent Office" left={67} top={0} width={49} height={30} />}
          <Sprite
            testId="rent-office-talker"
            src={`${FOLDER}/${talkerFolder}/talker_${talkerCel}.png`}
            alt="Landlord"
            left={115}
            top={0}
            width={68}
            height={55}
            zIndex={3}
          />
        </>
      )}
      {isOpen && (
        <>
          <AuthenticListLine
            testId="btn-pay-rent" {...line} top={60} onClick={payRent}
            label={`Pay rent for 1 month.  ${priceTag(debt > 0 ? quoteRentAdvance(player) : quoteRentPayment(player))}`}
          />
          <AuthenticListLine testId="btn-more-time" {...line} top={70} onClick={askForTime} label="Ask For More Time." />
          <AuthenticListLine
            testId="btn-rent-low-cost" {...line} top={80} onClick={() => askToMove('low_cost')}
            label={`Rent Low-Cost Apartment  ${priceTag(apartmentRent('low_cost'))}`}
          />
          <AuthenticListLine
            testId="btn-rent-security" {...line} top={90} onClick={() => askToMove('security')}
            label={`Rent Security Apartment  ${priceTag(apartmentRent('security'))}`}
          />
          {debt > 0 && (
            <AuthenticListLine
              testId="btn-pay-garnishment" {...line} top={100} onClick={payDebt}
              label={`Pay Garnishment Balance  ${priceTag(debt)}`}
            />
          )}
        </>
      )}
      <TimeClock cel={clockCel} left={0} top={0} />
      {job && <AuthenticButton testId="btn-rent-office-work" name="work" left={75} onClick={work} label="Work" title="Work shift (W)" />}
      <AuthenticButton testId="btn-rent-office-done" name="done" left={143} onClick={onClose} label="Done" title="Done / Exit (Esc / D)" />
      {renderSpeech({ testId: 'rent-office-speech-bubble', speaker: 'right', speech: activeSpeech, onDismiss: clearSpeech })}
    </AuthenticWindow>
  );
}

function firstLog(result: any): { key?: string } | undefined {
  return Array.isArray(result) ? result[0] : result;
}
