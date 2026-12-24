import { useEffect, useState } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { CampaignBundle } from '../../../engine/dataLoader';
import { calcItemPrice } from '../../../engine/economyEngine';
import type { PlayerState } from '../../../engine/gameState';
import { getAvailableItemsForBuilding } from '../../../engine/shopStock';
import {
  AuthenticButton, AuthenticListLine, AuthenticSpeechBubble, AuthenticWindow, Sprite, useAuthenticKeys
} from '../../authentic/AuthenticWindow';
import { pickLine } from '../../authentic/sierraText';
import type { ListColors } from '../../authentic/sierraStyle';
import { useAuthenticBuilding } from './useAuthenticBuilding';
import { TimeClock, useAuthenticWork } from './useAuthenticWork';

export interface ShopGood {
  id: string;
  label: string;
  price: number;
  left: number;
  top: number;
  hotkey: string;
  /** Shown in the shop window once the item is bought. */
  picture?: string;
}

export interface ShopLayout {
  buildingId: string;
  /** Its folder in `/assets/authentic/buildings`. */
  folder: string;
  /** Where in that folder the pictures of the goods are, if not in `pictures`. */
  pictureFolder?: string;
  /** Starts the test ids. */
  slug: string;
  windowTestId?: string;
  itemTestId: string;
  /** Shows the goods one after another until something is bought. */
  isParadingGoods?: boolean;
  greetings: readonly string[];
  thanks: readonly string[];
  notEnoughCash: string;
  colors: ListColors;
  lineWidth: number;
  leader?: 'dots' | 'space';
  clerkTop: number;
  /** Where the bought item and the time clock are shown. */
  display: { left: number; top: number };
}

interface AuthenticShopProps {
  layout: ShopLayout;
  goods: ShopGood[];
  player: PlayerState;
  campaign: CampaignBundle;
  onAction: (action: ControllerAction) => unknown;
  onClose: () => void;
}

const PARADE_INTERVAL_MS = 3200;

/** Every place in the original with a price list: scripts 203, 208, 209, 210 and 211. */
export function AuthenticShop({ layout, goods, player, campaign, onAction, onClose }: AuthenticShopProps) {
  const { slug, display } = layout;
  const folder = `buildings/${layout.folder}`;
  const [boughtPicture, setBoughtPicture] = useState<string>();
  const [paraded, setParaded] = useState(0);
  const { activeSpeech, talkerCel, talkerFolder, triggerSpeech, clearSpeech, addAnimTimer } = useAuthenticBuilding({
    isCdrom: campaign.id === '1990_classic_cdrom',
    greetings: layout.greetings,
  });
  const { job, clockCel, work, hideClock } = useAuthenticWork({
    player, campaign, buildingId: layout.buildingId, onAction, triggerSpeech, addAnimTimer
  });

  const isParading = Boolean(layout.isParadingGoods) && !boughtPicture && clockCel === null;
  const picture = boughtPicture ?? (layout.isParadingGoods ? goods[paraded]?.picture : undefined);
  useEffect(() => {
    if (!isParading) return;
    const interval = setInterval(() => setParaded(i => (i + 1) % goods.length), PARADE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isParading, goods.length]);

  const buy = (good: ShopGood) => {
    if (player.money < good.price) {
      triggerSpeech(layout.notEnoughCash, 2800);
      return;
    }
    onAction({ type: 'buy', itemId: good.id });
    hideClock();
    setBoughtPicture(good.picture);
    triggerSpeech(pickLine(layout.thanks));
  };

  useAuthenticKeys(event => {
    const key = event.key.toUpperCase();
    const good = goods.find(g => g.hotkey === key);
    if (key === 'ESCAPE' || key === 'D' || key === 'X') {
      event.preventDefault();
      if (key === 'ESCAPE') event.stopImmediatePropagation();
      onClose();
    } else if (key === 'W' && job) {
      event.preventDefault();
      work();
    } else if (good) {
      event.preventDefault();
      buy(good);
    }
  });

  return (
    <AuthenticWindow testId={layout.windowTestId ?? `authentic-${slug}`}>
      <Sprite src={`${folder}/bg.png`} left={0} top={0} width={183} height={112} />
      <Sprite
        testId={`${slug}-talker`}
        src={`${folder}/${talkerFolder}/talker_${talkerCel}.png`}
        alt="Clerk"
        left={115}
        top={layout.clerkTop}
        width={68}
        height={55}
        zIndex={3}
      />
      {picture && (
        <Sprite testId={`${slug}-counter`} src={`${folder}/${layout.pictureFolder ?? 'pictures'}/${picture}.png`} {...display} width={68} height={55} zIndex={4} />
      )}
      {goods.map(good => (
        <AuthenticListLine
          key={good.id}
          testId={`${layout.itemTestId}-${good.id}`}
          left={good.left}
          top={good.top}
          width={layout.lineWidth}
          label={good.label}
          leader={layout.leader}
          price={`$${good.price}`}
          colors={layout.colors}
          onClick={() => buy(good)}
          title={`${good.label} ($${good.price}) - Press ${good.hotkey}`}
        />
      ))}
      <TimeClock cel={clockCel} {...display} />
      {job && <AuthenticButton testId={`btn-${slug}-work`} name="work" left={75} onClick={work} label="Work" title="Work shift (W)" />}
      <AuthenticButton testId={`btn-${slug}-done`} name="done" left={143} onClick={onClose} label="Done" title="Done / Exit (Esc / D)" />
      {activeSpeech && (
        <AuthenticSpeechBubble testId={`${slug}-speech-bubble`} speaker="right" speakerTop={layout.clerkTop} onClick={clearSpeech}>{activeSpeech}</AuthenticSpeechBubble>
      )}
    </AuthenticWindow>
  );
}

/** Prices the goods of a shop that always sells the same things in the same places. */
export function priceFixedGoods(
  goods: readonly Omit<ShopGood, 'price'>[],
  buildingId: string,
  campaign: CampaignBundle,
  economicIndex: number
): ShopGood[] {
  const building = campaign.buildings.find(b => b.id === buildingId);
  // The week and the player only matter to shops with changing stock
  const stock = building ? getAvailableItemsForBuilding(building, campaign, 1, '') : [];
  return goods.flatMap(good => {
    const item = stock.find(i => i.id === good.id);
    return item ? [{ ...good, price: calcItemPrice(item, economicIndex) }] : [];
  });
}
