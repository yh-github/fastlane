import { useMemo } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { CampaignBundle } from '../../../engine/dataLoader';
import type { PlayerState } from '../../../engine/gameState';
import { sierraLine, sierraLines } from '../../authentic/sierraText';
import { AuthenticShop, priceFixedGoods, type ShopLayout } from './AuthenticShop';

/** Script 209, views 809, 359 and 709. */
const LAYOUT: ShopLayout = {
  buildingId: 'qt_clothing',
  folder: 'qt_clothing',
  slug: 'qt-clothing',
  itemTestId: 'clothing-item',
  greetings: sierraLines('209', 0, 8),
  thanks: sierraLines('209', 9, 29),
  notEnoughCash: sierraLine('209', 30),
  colors: { color: '#000000', shadow: '#5890c0' },
  lineWidth: 91,
  leader: 'space',
  clerkTop: 0,
  display: { left: 0, top: 57 },
};

const GOODS = [
  { id: 'business_suit', label: 'Business Suit', left: 84, top: 63, hotkey: '1', picture: '1_1' },
  { id: 'dress_clothes', label: 'Dress Clothes', left: 84, top: 78, hotkey: '2', picture: '1_2' },
  { id: 'casual_clothes', label: 'Casual Clothes', left: 84, top: 93, hotkey: '3', picture: '1_0' },
];

interface AuthenticQtClothingProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => unknown;
  onClose: () => void;
  campaign: CampaignBundle;
  economicIndex: number;
}

export function AuthenticQtClothing({ campaign, economicIndex, ...props }: AuthenticQtClothingProps) {
  const goods = useMemo(() => priceFixedGoods(GOODS, LAYOUT.buildingId, campaign, economicIndex), [campaign, economicIndex]);
  return <AuthenticShop layout={LAYOUT} goods={goods} campaign={campaign} {...props} />;
}
