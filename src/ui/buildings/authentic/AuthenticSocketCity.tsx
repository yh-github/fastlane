import { useMemo } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { CampaignBundle } from '../../../engine/dataLoader';
import type { PlayerState } from '../../../engine/gameState';
import { sierraLine, sierraLines } from '../../authentic/sierraText';
import { AuthenticShop, priceFixedGoods, type ShopLayout } from './AuthenticShop';

/** Script 208, views 808, 358 and 708. */
const LAYOUT: ShopLayout = {
  buildingId: 'socket_city',
  folder: 'socket_city',
  slug: 'socket-city',
  itemTestId: 'appliance-item',
  greetings: sierraLines('208', 0, 15),
  thanks: sierraLines('208', 16, 46),
  notEnoughCash: sierraLine('208', 47),
  colors: { color: '#285068', shadow: '#98b8e0' },
  lineWidth: 102,
  clerkTop: 57,
  display: { left: 0, top: 0 },
};

const GOODS = [
  { id: 'refrigerator', label: 'Refrigerator', left: 77, top: 31, hotkey: '1', picture: '1_0' },
  { id: 'freezer', label: 'Freezer', left: 77, top: 39, hotkey: '2', picture: '1_1' },
  { id: 'stove', label: 'Stove', left: 77, top: 47, hotkey: '3', picture: '1_2' },
  { id: 'color_tv', label: 'Color TV', left: 10, top: 60, hotkey: '4', picture: '1_3' },
  { id: 'vcr', label: 'VCR', left: 10, top: 68, hotkey: '5', picture: '1_4' },
  { id: 'stereo', label: 'Stereo', left: 10, top: 76, hotkey: '6', picture: '1_5' },
  { id: 'microwave', label: 'Microwave', left: 10, top: 84, hotkey: '7', picture: '1_6' },
  { id: 'hot_tub', label: 'Hot Tub', left: 10, top: 92, hotkey: '8', picture: '1_7' },
  { id: 'computer', label: 'Computer', left: 10, top: 100, hotkey: '9', picture: '1_8' },
];

interface AuthenticSocketCityProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => unknown;
  onClose: () => void;
  campaign: CampaignBundle;
  economicIndex: number;
}

export function AuthenticSocketCity({ campaign, economicIndex, ...props }: AuthenticSocketCityProps) {
  const goods = useMemo(() => priceFixedGoods(GOODS, LAYOUT.buildingId, campaign, economicIndex), [campaign, economicIndex]);
  return <AuthenticShop layout={LAYOUT} goods={goods} campaign={campaign} {...props} />;
}
