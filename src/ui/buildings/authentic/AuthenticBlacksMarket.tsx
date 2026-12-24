import { useMemo } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { CampaignBundle } from '../../../engine/dataLoader';
import type { PlayerState } from '../../../engine/gameState';
import { sierraLine, sierraLines } from '../../authentic/sierraText';
import { AuthenticShop, priceFixedGoods, type ShopLayout } from './AuthenticShop';

/** Script 203, views 803, 353 and 703. */
const LAYOUT: ShopLayout = {
  buildingId: 'blacks_market',
  folder: 'blacks_market',
  slug: 'blacks-market',
  itemTestId: 'market-item',
  greetings: sierraLines('203', 0, 13),
  thanks: sierraLines('203', 14, 46),
  notEnoughCash: sierraLine('203', 47),
  colors: { color: '#404858', shadow: '#a0b0c8' },
  lineWidth: 106,
  clerkTop: 0,
  display: { left: 0, top: 57 },
};

const GOODS = [
  { id: 'food_1week', label: 'Food For 1 Week', left: 6, top: 31, hotkey: '1', picture: '1_0' },
  { id: 'food_2weeks', label: 'Food For 2 Weeks', left: 6, top: 46, hotkey: '2', picture: '1_1' },
  { id: 'food_4weeks', label: 'Food For 4 Weeks', left: 75, top: 64, hotkey: '3', picture: '1_2' },
  { id: 'lottery_tickets', label: '10 Lottery Tickets', left: 74, top: 79, hotkey: '4', picture: '1_3' },
  { id: 'newspaper', label: 'Newspaper', left: 75, top: 94, hotkey: '5', picture: '1_4' },
];

interface AuthenticBlacksMarketProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => unknown;
  onClose: () => void;
  campaign: CampaignBundle;
  economicIndex: number;
}

export function AuthenticBlacksMarket({ campaign, economicIndex, ...props }: AuthenticBlacksMarketProps) {
  const goods = useMemo(() => priceFixedGoods(GOODS, LAYOUT.buildingId, campaign, economicIndex), [campaign, economicIndex]);
  return <AuthenticShop layout={LAYOUT} goods={goods} campaign={campaign} {...props} />;
}
