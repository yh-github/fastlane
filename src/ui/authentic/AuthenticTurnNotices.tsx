/**
 * AuthenticTurnNotices.tsx — What happened to the player at the start of the turn (scripts 111 and 116).
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameEvent, PlayerState } from '../../engine/gameState';
import { FallingBills } from './AuthenticLotteryModal';
import { AuthenticMessage, AuthenticOverlay, AuthenticText, Sprite, useAuthenticKeys } from './AuthenticWindow';

const NOTICE = { left: 47, top: 16, width: 86, height: 84 };
const CENTER = NOTICE.left + NOTICE.width / 2;

interface Notice {
  /** Picture in `notices/` */
  picture: string;
  /** What to write on it, and how far down */
  lines?: { top: number; text: (event: GameEvent, player: PlayerState) => string }[];
}

const dollars = (param: string) => (event: GameEvent) => `$${event.params?.[param] ?? 0}`;
const playerName = (_: GameEvent, player: PlayerState) => player.name;

const WORN_OUT: Notice = { picture: 'clothes' };
const FOOD_SPOILED: Notice = { picture: 'food_spoiled' };
const EXCESS_FOOD: Notice = { picture: 'excess_food' };
const DOCTOR: Notice = { picture: 'doctor', lines: [{ top: 75, text: dollars('cost') }] };

const NOTICES: Record<string, Notice> = {
  'events.starvation': { picture: 'starvation' },
  'events.applianceBroke': {
    picture: 'repair',
    lines: [{ top: 65, text: event => String(event.params?.appliance ?? '') }, { top: 75, text: dollars('repairCost') }],
  },
  'events.rent.due': { picture: 'rent_due', lines: [{ top: 65, text: dollars('amount') }] },
  'events.rent.due_nodenied': { picture: 'rent_due', lines: [{ top: 65, text: dollars('amount') }] },
  'events.doctorVisit': DOCTOR,
  'events.doctorVisit_reasons': DOCTOR,
  'events.loan.overdue': { picture: 'loan_overdue' },
  'events.loan.due': { picture: 'loan_due' },
  'events.clothes.casual': WORN_OUT,
  'events.clothes.dress': WORN_OUT,
  'events.clothes.business': WORN_OUT,
  'events.marketCrash.jobLost': { picture: 'fired', lines: [{ top: 15, text: playerName }] },
  'events.marketCrash.wageCut': {
    picture: 'wage_cut',
    lines: [{ top: 5, text: playerName }, { top: 71, text: (_, player) => `$${player.currentWage} an hour` }],
  },
  'events.foodSpoiled.noFridge': FOOD_SPOILED,
  'events.foodSpoiled.noFridge_qol': FOOD_SPOILED,
  'events.foodSpoiled.ateSpoiled': FOOD_SPOILED,
  'events.foodSpoiled.ateSpoiled_qol': FOOD_SPOILED,
  'events.foodSpoiled.tooMuch': EXCESS_FOOD,
  'events.foodSpoiled.tooMuch_qol': EXCESS_FOOD,
  'events.foodSpoiled.tooMuch_freezer_qol': EXCESS_FOOD,
  'events.computerProfit': { picture: 'computer_income', lines: [{ top: 35, text: dollars('profit') }] },
  'events.donation': { picture: 'charity', lines: [{ top: 35, text: dollars('amount') }] },
  'events.lottery': {
    picture: 'lottery',
    lines: [
      { top: 4, text: playerName },
      { top: 65, text: event => String(event.params?.amount ?? '') }, // The picture has the dollar sign
    ],
  },
};

/** The way of the ambulance around the window: where it is headed, and which way it faces. */
const AMBULANCE_ROUTE = [
  { left: 141, top: 95, facing: 0, width: 41, height: 16 },
  { left: 165, top: -26, facing: 1, width: 16, height: 32 },
  { left: -20, top: 0, facing: 2, width: 41, height: 16 },
  { left: 0, top: 79, facing: 3, width: 16, height: 32 },
  { left: 141, top: 95, facing: 0, width: 41, height: 16 },
];
const AMBULANCE_START = { left: -30, top: 95 };
const LEG_MS = 500;

/** Drives once around the notice, then parks. */
function Ambulance() {
  const [leg, setLeg] = useState(-1);
  useEffect(() => {
    if (leg >= AMBULANCE_ROUTE.length - 1) return;
    const timer = setTimeout(() => setLeg(leg + 1), leg < 0 ? 50 : LEG_MS);
    return () => clearTimeout(timer);
  }, [leg]);

  const { facing, width, height } = AMBULANCE_ROUTE[Math.max(leg, 0)];
  const { left, top } = leg < 0 ? AMBULANCE_START : AMBULANCE_ROUTE[leg];
  return (
    <div
      data-testid="notice-ambulance"
      style={{
        position: 'absolute', left: `${left}px`, top: `${top}px`, zIndex: 6,
        transition: `left ${LEG_MS}ms linear, top ${LEG_MS}ms linear`,
      }}
    >
      <Sprite src={`notices/hospital_1_${facing}.png`} left={0} top={0} width={width} height={height} />
    </div>
  );
}

interface AuthenticTurnNoticesProps {
  events: GameEvent[];
  player: PlayerState;
  onComplete: () => void;
}

/** One notice at a time. A click or a key shows the next one. */
export function AuthenticTurnNotices({ events, player, onComplete }: AuthenticTurnNoticesProps) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const event = events[index];

  const showNext = () => {
    if (index < events.length - 1) setIndex(index + 1);
    else onComplete();
  };

  useAuthenticKeys(keyEvent => {
    if (![' ', 'Enter', 'Escape'].includes(keyEvent.key)) return;
    keyEvent.preventDefault();
    keyEvent.stopImmediatePropagation();
    if (!keyEvent.repeat) showNext();
  });

  const notice = NOTICES[event.key];
  return (
    <AuthenticOverlay testId="turn-events-overlay" onClick={showNext}>
      {notice ? (
        <>
          {notice.picture === 'lottery' && <FallingBills key={index} />}
          <div key={`notice-${index}`} className="sierra-notice" data-testid="turn-notice">
            <Sprite src={`notices/${notice.picture}.png`} alt={t(event.key, event.params as any) as string} {...NOTICE} />
            {notice.lines?.map(({ top, text }) => (
              <AuthenticText key={top} font="notice" center={CENTER} top={NOTICE.top + top}>{text(event, player)}</AuthenticText>
            ))}
          </div>
          {notice.picture === 'doctor' && <Ambulance key={`ambulance-${index}`} />}
        </>
      ) : (
        <AuthenticMessage testId="turn-notice">{t(event.key, event.params as any) as string}</AuthenticMessage>
      )}
    </AuthenticOverlay>
  );
}
