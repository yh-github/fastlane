import { useMemo } from 'react';
import type { ControllerAction } from '../../../engine/gameController';
import type { CampaignBundle } from '../../../engine/dataLoader';
import type { PlayerState } from '../../../engine/gameState';
import { AuthenticShop, priceFixedGoods } from './AuthenticShop';
import { MONOLITH_LAYOUT, MONOLITH_MENU } from './monolithBurgersData';

interface AuthenticMonolithBurgersProps {
  player: PlayerState;
  onAction: (action: ControllerAction) => unknown;
  onClose: () => void;
  campaign: CampaignBundle;
  economicIndex?: number;
}

export function AuthenticMonolithBurgers({ campaign, economicIndex = 0, ...props }: AuthenticMonolithBurgersProps) {
  const goods = useMemo(
    () => priceFixedGoods(MONOLITH_MENU, MONOLITH_LAYOUT.buildingId, campaign, economicIndex),
    [campaign, economicIndex]
  );
  return <AuthenticShop layout={MONOLITH_LAYOUT} goods={goods} campaign={campaign} {...props} />;
}
