import { useMemo } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { CampaignBundle } from '../../../engine/dataLoader';
import type { PlayerState } from '../../../engine/gameState';
import { calcItemPrice } from '../../../engine/economyEngine';
import { getAvailableItemsForBuilding } from '../../../engine/shopStock';
import { sierraLine, sierraLines } from '../../authentic/sierraText';
import { AuthenticShop, type ShopGood, type ShopLayout } from './AuthenticShop';

/** Script 211, views 811, 361 and 711. */
const LAYOUT: ShopLayout = {
  buildingId: 'z_mart',
  folder: 'z_mart',
  slug: 'z-mart',
  itemTestId: 'z-mart-item',
  greetings: sierraLines('211', 0, 10),
  thanks: sierraLines('211', 11, 26),
  notEnoughCash: sierraLine('211', 27),
  colors: { color: '#204838', shadow: '#90c898' },
  lineWidth: 100,
  clerkTop: 0,
  display: { left: 0, top: 57 },
};

/** The shop's own names, and the picture shown once the item is bought. */
const GOODS: Record<string, { label: string; picture: string }> = {
  refrigerator: { label: 'Refrigerator', picture: '1_0' },
  stove: { label: 'Stove', picture: '1_1' },
  stereo: { label: 'Stereo', picture: '1_2' },
  color_tv: { label: 'Color TV', picture: '1_3' },
  bw_tv: { label: 'Black & White TV', picture: '1_4' },
  microwave: { label: 'Microwave', picture: '1_5' },
  vcr: { label: 'VCR', picture: '1_6' },
  casual_clothes: { label: 'Casual Clothes', picture: '1_7' },
  dress_clothes: { label: 'Dress Clothes', picture: '1_8' },
  baseball_tickets: { label: 'Baseball Tickets', picture: '1_9' },
  theatre_tickets: { label: 'Theatre Tickets', picture: '1_10' },
  concert_tickets: { label: 'Concert Tickets', picture: '1_11' },
  encyclopedia: { label: 'Encyclopedia', picture: '1_12' },
  dictionary: { label: 'Dictionary', picture: '1_13' },
  atlas: { label: 'Atlas', picture: '1_14' },
  dog_food: { label: 'Dog Food', picture: '1_15' },
  '8track': { label: '8-Track Player', picture: '2_0' },
  capote: { label: 'Works of Capote', picture: '2_1' },
};

const GOODS_ON_SALE = 6;

interface AuthenticZMartProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => unknown;
  onClose: () => void;
  campaign: CampaignBundle;
  economicIndex: number;
  turn?: number;
  gameSeed?: number;
}

export function AuthenticZMart({ campaign, economicIndex, turn = 1, gameSeed, player, ...props }: AuthenticZMartProps) {
  const goods = useMemo((): ShopGood[] => {
    const building = campaign.buildings.find(b => b.id === LAYOUT.buildingId);
    if (!building) return [];
    return getAvailableItemsForBuilding(building, campaign, turn, player.id, gameSeed)
      .slice(0, GOODS_ON_SALE)
      .map((item, i) => ({
        id: item.id,
        label: GOODS[item.id]?.label ?? item.name,
        picture: GOODS[item.id]?.picture,
        price: calcItemPrice(item, economicIndex),
        left: 11,
        top: 40 + i * 10,
        hotkey: String(i + 1),
      }));
  }, [campaign, turn, player.id, gameSeed, economicIndex]);
  return <AuthenticShop layout={LAYOUT} goods={goods} campaign={campaign} player={player} {...props} />;
}
