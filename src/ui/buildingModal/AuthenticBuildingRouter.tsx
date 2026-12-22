import { useTranslation } from 'react-i18next';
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
  building,
  player,
  campaign,
  turn,
  economicIndex,
  rules,
  pawnShopItemsForSale,
  economySimulation,
  gameSeed,
  livesHere,
  bankTab,
  onBankTabChange,
  onAction,
  onClose,
}: AuthenticBuildingRouterProps) {
  const { t } = useTranslation();

  if (building.id === 'burger_palace') {
    return (
      <AuthenticMonolithBurgers
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={economicIndex}
        rules={rules}
      />
    );
  }
  if (building.id === 'bank' && bankTab === 'stocks') {
    return (
      <AuthenticBroker
        player={player}
        onAction={onAction}
        onClose={onClose}
        onReturn={() => onBankTabChange('banking')}
        campaign={campaign}
        turn={turn}
        economicIndex={economicIndex}
        economySimulation={economySimulation}
        rules={rules}
      />
    );
  }
  if (building.id === 'bank') {
    return (
      <AuthenticBank
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        turn={turn}
        economicIndex={economicIndex}
        rules={rules}
        onSeeBroker={() => {
          onAction({ type: 'open_broker' });
          onBankTabChange('stocks');
        }}
      />
    );
  }
  if (building.id === 'blacks_market') {
    return (
      <AuthenticBlacksMarket
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={economicIndex}
        rules={rules}
      />
    );
  }
  if (building.id === 'qt_clothing') {
    return (
      <AuthenticQtClothing
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={economicIndex}
        rules={rules}
      />
    );
  }
  if (building.id === 'socket_city') {
    return (
      <AuthenticSocketCity
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={economicIndex}
        rules={rules}
      />
    );
  }
  if (building.id === 'z_mart') {
    return (
      <AuthenticZMart
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={economicIndex}
        rules={rules}
        turn={turn}
        gameSeed={gameSeed}
      />
    );
  }
  if (building.id === 'pawn_shop') {
    return (
      <AuthenticPawnShop
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={economicIndex}
        rules={rules}
        pawnShopItemsForSale={pawnShopItemsForSale}
      />
    );
  }
  if (building.id === 'university') {
    return (
      <AuthenticUniversity
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={economicIndex}
        rules={rules}
      />
    );
  }
  if (building.id === 'employment_office') {
    return (
      <AuthenticEmploymentOffice
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        economicIndex={economicIndex}
        rules={rules}
      />
    );
  }
  if (building.id === 'factory') {
    return (
      <AuthenticFactory
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        rules={rules}
      />
    );
  }
  if (building.id === 'apartment_complex') {
    return (
      <AuthenticRentOffice
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        rules={rules}
        turn={turn}
      />
    );
  }
  if (building.id === 'low_cost_housing' || building.id === 'security_apartments' || building.archetype === 'home') {
    return livesHere ? (
      <AuthenticHome
        player={player}
        onAction={onAction}
        onClose={onClose}
        campaign={campaign}
        building={building}
      />
    ) : (
      <div className="interaction-panel" data-testid="home-dont-live-here-panel">
        <h3>{t(`building.${building.id}`, { defaultValue: building.name })}</h3>
        <p style={{ fontSize: '12px' }}>{t('buildingModal.dontLiveHere', "You don't live here.")}</p>
        <button onClick={onClose} style={{ marginTop: '12px' }}>{t('common.close', { defaultValue: 'Close' })}</button>
      </div>
    );
  }
  return null;
}
