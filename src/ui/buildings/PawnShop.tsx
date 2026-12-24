import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ItemDef, CampaignBundle } from '../../engine/dataLoader';
import type { PawnedItem } from '../../engine/gameState';
import type { ViewRules } from '../../hooks/useDisplaySettings';
import { StoreFront } from './StoreFront';
import { CuriosCard } from './pawn/CuriosCard';
import { JunkBins } from './pawn/JunkBins';
import { PawnableItems, RedeemableItems } from './pawn/PawnAndRedeem';
import { ForfeitedStock, WeeklyStock } from './pawn/PawnShopShelves';
import { useTightLayout } from './pawn/useTightLayout';
import type { InteractionProps } from './types';

export function PawnShop({
  player,
  onAction,
  economicIndex = 0,
  pawnShopItemsForSale = [],
  rules,
  campaign,
  availableItems = [],
  initialTab,
  compact = false
}: InteractionProps & {
  economicIndex?: number;
  pawnShopItemsForSale?: PawnedItem[];
  rules?: ViewRules;
  campaign?: CampaignBundle;
  availableItems?: ItemDef[];
  initialTab?: 'buy' | 'pawn';
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'buy' | 'pawn'>(initialTab ?? 'buy');
  const panelRef = useRef<HTMLDivElement>(null);
  const rummageBatch = player.pendingPawnRummage;
  const isTight = useTightLayout(panelRef, compact, `${availableItems.length}/${rummageBatch?.map(item => item.id).join()}`);

  const shop = { player, onAction, campaign, rules, compact, priceContext: { campaign, rules, economicIndex } };
  const pawnedCount = player.inventory.pawnedItems?.length ?? 0;

  const renderTab = (tab: typeof activeTab, label: string) => (
    <button
      data-testid={`tab-pawnshop-${tab}`}
      onClick={() => setActiveTab(tab)}
      style={{
        flex: 1,
        padding: compact ? '6px 10px' : '10px 14px',
        minHeight: compact ? '32px' : '40px',
        borderRadius: '6px',
        fontWeight: 'bold',
        background: activeTab === tab ? 'var(--accent-cyan, #00e5ff)' : 'rgba(255,255,255,0.05)',
        color: activeTab === tab ? '#000' : '#fff',
        border: activeTab === tab ? '1px solid var(--accent-cyan, #00e5ff)' : '1px solid #444',
        cursor: 'pointer',
        fontSize: compact ? '12px' : '13px',
        transition: 'all 0.15s ease'
      }}
    >
      {label}
    </button>
  );

  return (
    <div ref={panelRef} className={`interaction-panel pawn-shop-panel ${isTight ? 'interaction-panel--compact' : ''}`}>
      {/* Primary Navigation Tabs: Prevent accidental selling */}
      <div style={{
        display: 'flex',
        gap: '8px',
        marginBottom: isTight ? '8px' : '16px',
        position: 'sticky',
        top: 0,
        zIndex: 10,
        background: 'var(--panel-bg, #13132c)',
        paddingTop: '2px',
        paddingBottom: isTight ? '4px' : '8px'
      }}>
        {renderTab('buy', `🛒 ${t('pawnShop.tabBuy', { defaultValue: 'Buy & Browse' })}`)}
        {renderTab('pawn', `⚖️ ${t('pawnShop.tabPawn', { defaultValue: 'Pawn & Redeem' })}${pawnedCount > 0 ? ` (${pawnedCount})` : ''}`)}
      </div>

      {activeTab === 'buy' && (
        <div>
          {rules?.pawnRummageBins && <JunkBins {...shop} isTight={isTight} />}
          {availableItems.length > 0 && (!rules?.pawnRummageBins || !rummageBatch) ? (
            <WeeklyStock {...shop} items={availableItems} isTight={isTight} />
          ) : (
            <p style={{ fontSize: '12px', fontStyle: 'italic', color: '#888' }}>
              {t('pawnShop.noStock', { defaultValue: 'No goods currently on display.' })}
            </p>
          )}
          {pawnShopItemsForSale.length > 0 && <ForfeitedStock {...shop} items={pawnShopItemsForSale} />}
        </div>
      )}

      {activeTab === 'pawn' && (
        <div>
          <CuriosCard {...shop} />
          <PawnableItems {...shop} />
          <RedeemableItems {...shop} />
        </div>
      )}
    </div>
  );
}

export function DiscountAndPawnShop({ player, onAction, availableItems, economicIndex = 0, pawnShopItemsForSale = [], rules, campaign }: InteractionProps & { availableItems: ItemDef[], economicIndex?: number, pawnShopItemsForSale?: PawnedItem[], rules?: ViewRules, campaign?: CampaignBundle }) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'store' | 'pawn'>('store');

  return (
    <div className="interaction-panel discount-pawn-shop">
      <div className="tabs" style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
        <button 
          className={`tab-btn ${activeTab === 'store' ? 'active' : ''}`}
          onClick={() => setActiveTab('store')}
          style={{ flex: 1, padding: '10px', background: activeTab === 'store' ? '#4CAF50' : '#333', color: 'white', border: 'none', borderRadius: '4px' }}
        >
          {t('pawnShop.retailTab', { defaultValue: '🛒 Retail Store' })}
        </button>
        <button 
          className={`tab-btn ${activeTab === 'pawn' ? 'active' : ''}`}
          onClick={() => setActiveTab('pawn')}
          style={{ flex: 1, padding: '10px', background: activeTab === 'pawn' ? '#4CAF50' : '#333', color: 'white', border: 'none', borderRadius: '4px' }}
        >
          {t('pawnShop.tradeTab', { defaultValue: '⚖️ Pawn & Trade' })}
        </button>
      </div>

      {activeTab === 'store' && (
        <StoreFront 
          player={player}
          onAction={onAction}
          availableItems={availableItems}
          economicIndex={economicIndex}
          rules={rules}
        />
      )}
      
      {activeTab === 'pawn' && (
        <PawnShop 
          player={player}
          onAction={onAction}
          economicIndex={economicIndex}
          pawnShopItemsForSale={pawnShopItemsForSale}
          rules={rules}
          campaign={campaign}
          availableItems={availableItems.filter(i => i.id === 'knick_knack' || i.id === 'spare_parts')}
        />
      )}
    </div>
  );
}
