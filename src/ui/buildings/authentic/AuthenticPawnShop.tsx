import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlayerState, GameRules, PawnedItem } from '../../../engine/gameState';
import type { CampaignBundle } from '../../../engine/dataLoader';
import { calcItemPrice } from '../../../engine/economyEngine';
import type { ControllerAction } from '../../../engine/gameController';
import { listPawnableItems, quoteForfeitedItem, quotePawnValue, quoteRedeem } from '../../../engine/quotes';
import { AuthenticButton, AuthenticListLine, AuthenticWindow, Sprite, useAuthenticKeys } from '../../authentic/AuthenticWindow';
import { pickLine } from '../../authentic/sierraText';
import { SIERRA_TEXT, listStyle } from '../../authentic/sierraStyle';
import { describeRefusal } from './actionRefusal';
import { PAWN_PICTURES, PAWN_SHOP_DIALOGUE, PAWN_SHOP_REFUSALS } from './pawnShopData';
import { useAuthenticBuilding } from './useAuthenticBuilding';
import { TimeClock, useAuthenticWork } from './useAuthenticWork';
import { useQuestion } from './useQuestion';

const FOLDER = 'buildings/pawn_shop';
const COLORS = { color: '#204838', shadow: '#78c0a0' };
const LIST_LEFT = 78;
const LIST_TOP = 40;
const LINE_HEIGHT = 10;

type Mode = 'menu' | 'pawn' | 'redeem' | 'buy';

const TITLES = {
  pawn: { text: 'Pawnable Items', left: 95, top: 27 },
  redeem: { text: 'Redeemable Items', left: 91, top: 25 },
  buy: { text: 'Buyable Items', left: 93, top: 25 },
};

const MENU: { mode: Exclude<Mode, 'menu'>; label: string; top: number }[] = [
  { mode: 'pawn', label: 'Pawn items', top: 40 },
  { mode: 'redeem', label: 'Redeem items', top: 60 },
  { mode: 'buy', label: 'Buy items', top: 80 },
];

interface AuthenticPawnShopProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => any;
  onClose: () => void;
  campaign: CampaignBundle;
  economicIndex: number;
  rules?: GameRules;
  pawnShopItemsForSale?: PawnedItem[];
}

/** Script 212, views 712, 362 and 708. */
export function AuthenticPawnShop({
  player, onAction, onClose, campaign, economicIndex, rules, pawnShopItemsForSale = []
}: AuthenticPawnShopProps) {
  const { t } = useTranslation();
  const {
    activeSpeech, talkerCel, talkerFolder, triggerSpeech, clearSpeech, addAnimTimer
  } = useAuthenticBuilding({ isCdrom: campaign.id === '1990_classic_cdrom', greetings: PAWN_SHOP_DIALOGUE.greetings });
  const { job, clockCel, work, hideClock } = useAuthenticWork({
    player, campaign, buildingId: 'pawn_shop', onAction, triggerSpeech, addAnimTimer
  });
  const { ask, handleQuestionKey, renderSpeech } = useQuestion();
  const [mode, setMode] = useState<Mode>('menu');
  const [selected, setSelected] = useState(0);
  const [picture, setPicture] = useState<string>();

  const priceContext = { campaign, rules, economicIndex };
  const nameOf = (itemId: string) => campaign.items?.find(i => i.id === itemId)?.name ?? itemId;

  const pawnable = listPawnableItems(player, campaign);
  const redeemable = player.inventory?.pawnedItems ?? [];
  // Only editions other than the original's have a stock of their own here
  const shopStock = campaign.buildings?.find(b => b.id === 'pawn_shop')?.inventory ?? [];
  const buyable = [
    ...shopStock.flatMap(({ itemId, priceOverride }) => {
      const item = campaign.items?.find(i => i.id === itemId);
      if (!item) return [];
      const price = calcItemPrice({ ...item, basePrice: priceOverride ?? item.basePrice ?? 50 }, economicIndex);
      return [{ itemId, price, action: { type: 'buy', itemId } as ControllerAction }];
    }),
    ...pawnShopItemsForSale.map(item => ({
      itemId: item.itemId,
      price: quoteForfeitedItem(item, priceContext),
      action: { type: 'buy_pawn_item', item } as ControllerAction,
    })),
  ];

  /** Makes the deal; the clerk thanks the player only if it went through. */
  const makeDeal = async (action: ControllerAction, received?: string) => {
    const refusal = describeRefusal(await onAction(action), PAWN_SHOP_REFUSALS, t);
    if (!refusal && received) {
      hideClock();
      setPicture(PAWN_PICTURES[received]);
    }
    triggerSpeech(refusal ?? pickLine(PAWN_SHOP_DIALOGUE.thanks));
  };

  const openList = (next: Exclude<Mode, 'menu'>) => {
    const lists = {
      pawn: { items: pawnable, empty: PAWN_SHOP_DIALOGUE.noItemsToSell },
      redeem: { items: redeemable, empty: PAWN_SHOP_DIALOGUE.noRedeemable },
      buy: { items: buyable, empty: PAWN_SHOP_DIALOGUE.noPawned },
    };
    if (lists[next].items.length === 0) {
      triggerSpeech(lists[next].empty);
      return;
    }
    setSelected(0);
    setMode(next);
  };

  const offerSelected = () => {
    const item = pawnable[selected];
    if (!item) return;
    ask({
      text: PAWN_SHOP_DIALOGUE.offer(quotePawnValue(item, priceContext), nameOf(item.id)),
      yes: 'Take It',
      no: 'Leave It',
      slug: 'offer',
      onYes: () => {
        setSelected(0);
        makeDeal({ type: 'pawn_item', item });
      },
      onNo: clearSpeech,
    });
  };

  useAuthenticKeys(event => {
    if (handleQuestionKey(event)) return;
    const key = event.key.toUpperCase();
    const index = Number(key) - 1;
    if (key === 'ESCAPE') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (mode === 'menu') onClose();
      else setMode('menu');
    } else if (key === 'D') {
      event.preventDefault();
      onClose();
    } else if (key === 'W' && job) {
      event.preventDefault();
      work();
    } else if (mode === 'menu') {
      const entry = MENU[index] ?? MENU.find(m => m.mode.startsWith(key.toLowerCase()));
      if (!entry) return;
      event.preventDefault();
      openList(entry.mode);
    } else if (mode === 'pawn') {
      const step = { ARROWDOWN: 1, ARROWUP: -1 }[key];
      if (step) setSelected(i => Math.min(pawnable.length - 1, Math.max(0, i + step)));
      else if (key === 'P' || key === 'ENTER') offerSelected();
      else return;
      event.preventDefault();
    }
  });

  return (
    <AuthenticWindow testId="authentic-pawn-shop">
      <Sprite src={`${FOLDER}/bg.png`} left={0} top={0} width={183} height={112} />
      <Sprite
        testId="pawn-shop-talker"
        src={`${FOLDER}/${talkerFolder}/talker_${talkerCel}.png`}
        alt="Pawnbroker"
        left={0}
        top={1}
        width={68}
        height={55}
        zIndex={3}
      />
      {picture && (
        <Sprite testId="pawn-shop-picture" src={`buildings/socket_city/pictures/${picture}.png`} left={0} top={56} width={68} height={55} zIndex={4} />
      )}
      {mode === 'menu' ? MENU.map(({ mode: next, label, top }) => (
        <button
          key={next}
          type="button"
          data-testid={`btn-${next}-mode`}
          onClick={() => openList(next)}
          aria-label={label}
          title={label}
          style={{
            position: 'absolute', left: '76px', top: `${top}px`, width: '99px', height: '11px',
            padding: 0, border: 'none', background: 'transparent', cursor: 'pointer',
          }}
        >
          <Sprite src={`${FOLDER}/${next}_items.png`} left={0} top={0} width={99} height={11} />
        </button>
      )) : (
        <span style={{ ...listStyle(COLORS), position: 'absolute', left: `${TITLES[mode].left}px`, top: `${TITLES[mode].top}px` }}>
          {TITLES[mode].text}
        </span>
      )}
      {mode === 'pawn' && (
        <div
          style={{
            position: 'absolute', left: '76px', top: '38px', width: '99px', height: '65px',
            overflowY: 'auto', scrollbarWidth: 'none', border: '1px solid #000', backgroundColor: '#fcfcfc', boxSizing: 'border-box',
          }}
        >
          {pawnable.map((item, i) => (
            <button
              key={`${item.id}-${i}`}
              type="button"
              data-testid={`pawn-item-${item.id}`}
              aria-pressed={i === selected}
              onClick={() => setSelected(i)}
              onDoubleClick={offerSelected}
              style={{
                ...SIERRA_TEXT.notice,
                display: 'block',
                width: '100%',
                padding: '0 3px',
                border: 'none',
                textAlign: 'left',
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                color: i === selected ? '#fcfcfc' : '#000',
                background: i === selected ? '#000' : 'transparent',
              }}
            >
              {nameOf(item.id)}
            </button>
          ))}
        </div>
      )}
      {mode === 'redeem' && redeemable.map((item, i) => (
        <AuthenticListLine
          key={`${item.itemId}-${i}`}
          testId={`redeem-item-${item.itemId}`}
          left={LIST_LEFT}
          top={LIST_TOP + i * LINE_HEIGHT}
          label={`${nameOf(item.itemId)} $${quoteRedeem(item, priceContext)}`}
          colors={COLORS}
          onClick={() => makeDeal({ type: 'redeem_item', item }, item.itemId)}
        />
      ))}
      {mode === 'buy' && buyable.map((entry, i) => (
        <AuthenticListLine
          key={`${entry.itemId}-${i}`}
          testId={`buy-pawn-item-${entry.itemId}`}
          left={LIST_LEFT}
          top={LIST_TOP + i * LINE_HEIGHT}
          label={`${nameOf(entry.itemId)} $${entry.price}`}
          colors={COLORS}
          onClick={() => makeDeal(entry.action, entry.itemId)}
        />
      ))}
      <TimeClock cel={clockCel} left={0} top={56} />
      {mode === 'menu' && job && <AuthenticButton testId="btn-pawn-work" name="work" left={75} onClick={work} label="Work" title="Work shift (W)" />}
      {mode === 'pawn' && <AuthenticButton testId="btn-pawn-item" name="pawn" left={77} onClick={offerSelected} label="Pawn" title="Pawn (P)" />}
      {mode !== 'menu' && <AuthenticButton testId="btn-pawn-back" name="done" left={110} onClick={() => setMode('menu')} label="Done" title="Back (Esc)" />}
      <AuthenticButton testId="btn-pawn-done" name="exit" left={143} onClick={onClose} label="Exit" title="Exit (D)" />
      {renderSpeech({ testId: 'pawn-shop-speech-bubble', speaker: 'left', speech: activeSpeech, onDismiss: clearSpeech })}
    </AuthenticWindow>
  );
}
