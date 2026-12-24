import type { ControllerAction } from '../../engine/gameController';
import type { BuildingDef, CampaignBundle } from '../../engine/dataLoader';
import type { EconomySimulationState, GameRules, PawnedItem, PlayerState } from '../../engine/gameState';
import { AuthenticMonolithBurgers } from '../buildings/authentic/AuthenticMonolithBurgers';
import { AuthenticBank } from '../buildings/authentic/AuthenticBank';
import { AuthenticBroker } from '../buildings/authentic/AuthenticBroker';
import { AuthenticBlacksMarket } from '../buildings/authentic/AuthenticBlacksMarket';
import { AuthenticQtClothing } from '../buildings/authentic/AuthenticQtClothing';
import { AuthenticSocketCity } from '../buildings/authentic/AuthenticSocketCity';
import { AuthenticZMart } from '../buildings/authentic/AuthenticZMart';
import { AuthenticPawnShop } from '../buildings/authentic/AuthenticPawnShop';
import { AuthenticUniversity } from '../buildings/authentic/AuthenticUniversity';
import { AuthenticEmploymentOffice } from '../buildings/authentic/AuthenticEmploymentOffice';
import { AuthenticFactory } from '../buildings/authentic/AuthenticFactory';
import { AuthenticRentOffice } from '../buildings/authentic/AuthenticRentOffice';
import { AuthenticHome } from '../buildings/authentic/AuthenticHome';

export const AUTHENTIC_REPLICA_BUILDING_IDS = new Set([
  'burger_palace',
  'bank',
  'blacks_market',
  'qt_clothing',
  'socket_city',
  'z_mart',
  'pawn_shop',
  'university',
  'employment_office',
  'factory',
  'apartment_complex',
  'low_cost_housing',
  'security_apartments',
]);

interface AuthenticBuildingRouterProps {
  building: BuildingDef;
  player: PlayerState;
  campaign: CampaignBundle;
  turn: number;
  economicIndex: number;
  rules: GameRules;
  pawnShopItemsForSale?: PawnedItem[];
  economySimulation?: EconomySimulationState;
  gameSeed?: number;
  livesHere: boolean;
  bankTab: 'banking' | 'stocks' | 'loans';
  onBankTabChange: (tab: 'banking' | 'stocks' | 'loans') => void;
  onAction: (action: ControllerAction) => Promise<any>;
  onClose: () => void;
}

export function AuthenticBuildingRouter({
  building, pawnShopItemsForSale, economySimulation, gameSeed, livesHere, bankTab, onBankTabChange, ...view
}: AuthenticBuildingRouterProps) {
  switch (building.id) {
    case 'burger_palace': return <AuthenticMonolithBurgers {...view} />;
    case 'blacks_market': return <AuthenticBlacksMarket {...view} />;
    case 'qt_clothing': return <AuthenticQtClothing {...view} />;
    case 'socket_city': return <AuthenticSocketCity {...view} />;
    case 'z_mart': return <AuthenticZMart {...view} gameSeed={gameSeed} />;
    case 'pawn_shop': return <AuthenticPawnShop {...view} pawnShopItemsForSale={pawnShopItemsForSale} />;
    case 'university': return <AuthenticUniversity {...view} />;
    case 'employment_office': return <AuthenticEmploymentOffice {...view} />;
    case 'factory': return <AuthenticFactory {...view} />;
    case 'apartment_complex': return <AuthenticRentOffice {...view} />;
    case 'bank':
      return bankTab === 'stocks' ? (
        <AuthenticBroker {...view} economySimulation={economySimulation} onReturn={() => onBankTabChange('banking')} />
      ) : (
        <AuthenticBank
          {...view}
          economySimulation={economySimulation}
          onSeeBroker={() => {
            view.onAction({ type: 'open_broker' });
            onBankTabChange('stocks');
          }}
        />
      );
    default:
      return building.archetype === 'home' ? <AuthenticHome {...view} building={building} livesHere={livesHere} /> : null;
  }
}
