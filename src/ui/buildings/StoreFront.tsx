import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ItemDef, CampaignBundle } from '../../engine/dataLoader';
import type { ViewRules } from '../../hooks/useDisplaySettings';
import { getClothesSwitchingRule } from '../../engine/rules';
import { calcItemPrice } from '../../engine/economyEngine';
import { calcUsedSpace, calcHousingSpaceCap } from '../../engine/statMath';
import { getItemDisplayName, getItemImagePath } from '../../utils/itemUtils';
import { previewAction } from '../../engine/actionPreview';
import { givesFastFoodSocial, supportsFastFoodCards } from '../../engine/shoppingEngine';
import { ItemCardModal } from './home/DurableCardModal';
import type { ClothesTier } from '../../engine/clothes';
import type { InteractionProps } from './types';

export function StoreFront({ player, onAction, availableItems, economicIndex = 0, rules, campaign }: InteractionProps & { availableItems: ItemDef[], economicIndex?: number, rules?: ViewRules, campaign?: CampaignBundle }) {
  const { t } = useTranslation();
  const currentSpace = calcUsedSpace(player, campaign, true);
  const maxSpace = calcHousingSpaceCap(player, campaign);
  const [modalItem, setModalItem] = useState<ItemDef | null>(null);

  const sellsClothes = availableItems.some(i => i.category === 'clothes');
  const clothesRule = getClothesSwitchingRule(rules);

  return (
    <div className="interaction-panel store-front-panel" style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
      {sellsClothes && clothesRule !== 'autoBest' && (
        <div 
          className="fitting-room-panel" 
          data-testid="store-fitting-room"
          style={{ 
            marginBottom: '8px', 
            padding: '6px 10px', 
            background: 'rgba(255, 255, 255, 0.05)', 
            borderRadius: '6px', 
            border: '1px solid rgba(255, 255, 255, 0.15)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
            <span>👔</span>
            <span style={{ fontWeight: 'bold', color: 'var(--accent-cyan, #00e5ff)' }}>
              {t('storeFront.fittingRoom', { defaultValue: 'Fitting Room' })}:
            </span>
            <span style={{ color: '#ccc' }}>
              {t('inventoryModal.wearing', 'Wearing:')} <strong>{player.inventory.selectedClothes && player.inventory.selectedClothes !== 'none' ? t(`inventoryModal.${player.inventory.selectedClothes}`, { defaultValue: player.inventory.selectedClothes }) : t('inventoryModal.none', 'None')}</strong>
            </span>
          </div>
          <select
            data-testid="fitting-room-select"
            value={player.inventory.selectedClothes || 'none'}
            onChange={(e) => onAction && onAction({ type: 'change_clothes', clothes: e.target.value as ClothesTier })}
            style={{ padding: '3px 8px', fontSize: '12px', borderRadius: '4px', background: '#1e293b', color: '#fff', border: '1px solid #475569', cursor: 'pointer' }}
          >
            <option value="none">{t('inventoryModal.none', 'None')}</option>
            <option value="casual" disabled={(player.inventory.casualClothesWeeks || 0) <= 0}>
              {t('inventoryModal.casual', 'Casual')} ({player.inventory.casualClothesWeeks || 0}w)
            </option>
            <option value="dress" disabled={(player.inventory.dressClothesWeeks || 0) <= 0}>
              {t('inventoryModal.dress', 'Dress')} ({player.inventory.dressClothesWeeks || 0}w)
            </option>
            <option value="business" disabled={(player.inventory.businessClothesWeeks || 0) <= 0}>
              {t('inventoryModal.business', 'Business')} ({player.inventory.businessClothesWeeks || 0}w)
            </option>
          </select>
        </div>
      )}
      <div 
        className="store-front-grid"
        style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', 
          gap: '10px', 
          padding: '2px 4px' 
        }}
      >
        {availableItems
          .filter(item => {
            if (rules?.advancedStores && (item.id === 'food_2weeks' || item.id === 'food_4weeks')) {
              return false;
            }
            return true;
          })
          .slice()
          .sort((a, b) => calcItemPrice(a, economicIndex) - calcItemPrice(b, economicIndex))
          .map(item => {
          const adjustedPrice = calcItemPrice(item, economicIndex);
          
          let alreadyOwned = false;
          let ownedCount = 0;
          if (item.category === 'book') {
            alreadyOwned = player.inventory.books.includes(item.id);
            ownedCount = alreadyOwned ? 1 : 0;
          } else if (item.category === 'appliance') {
            const ownedList = player.inventory.appliances.filter(a => a.id === item.id);
            alreadyOwned = ownedList.length > 0;
            ownedCount = ownedList.length;
          } else if (item.category === 'clothes') {
            let weeks = 0;
            if (item.id === 'casual_clothes') weeks = player.inventory.casualClothesWeeks || 0;
            else if (item.id === 'dress_clothes') weeks = player.inventory.dressClothesWeeks || 0;
            else if (item.id === 'business_suit') weeks = player.inventory.businessClothesWeeks || 0;
            alreadyOwned = weeks > 0;
            ownedCount = weeks;
          }

          let itemSpace = item.space ?? 0;
          if (item.category === 'book' && itemSpace === 0) {
            itemSpace = item.id === 'encyclopedia' ? 20 : 10;
          }

          const canAfford = player.money >= adjustedPrice;
          const hasSpace = !rules?.spaceCapping || itemSpace === 0 || (currentSpace + itemSpace <= maxSpace);

          let canBuy = true;
          let blockedTooltip: string | undefined;
          const freeSpace = Math.max(0, maxSpace - currentSpace);
          const explainNoSpace = () => t('pawnShop.notEnoughSpace', {
            space: itemSpace, free: freeSpace, defaultValue: `Not enough space (Requires ${itemSpace} space, you have ${freeSpace} free)`
          });
          const explainNoTime = () => t('storeFront.noTimeForMeal', { defaultValue: 'Not enough time (Costs 1 hour for 2nd+ fast food meal)' });

          if (campaign) {
            const previewEatMode = supportsFastFoodCards(item, rules) ? 'quick' : undefined;
            const preview = previewAction(
              player,
              { type: 'buy', itemId: item.id, ...(previewEatMode ? { eatMode: previewEatMode } : {}) },
              { campaign, rules, economicIndex }
            );
            canBuy = preview.feasible;
            if (!canBuy && preview.blockedReason) {
              if (preview.blockedReason.key === 'action.error.notEnoughSpace') {
                blockedTooltip = explainNoSpace();
              } else if (preview.blockedReason.key === 'action.error.notEnoughTimeBuy') {
                blockedTooltip = explainNoTime();
              } else {
                blockedTooltip = t(preview.blockedReason.key, {
                  ...preview.blockedReason.params,
                  defaultValue: 'Cannot buy'
                });
              }
            }
          } else {
            const isFastFood = item.category === 'food' && item.subcategory === 'fast_food';
            const givesSocial = givesFastFoodSocial(item, rules);
            const fastFoodMealsCount = player.turnFlags?.fastFoodMealsThisTurn || 0;
            const isSecondFastFood = !supportsFastFoodCards(item, rules) && isFastFood && givesSocial && fastFoodMealsCount >= 1;
            const hasTime = !isSecondFastFood || (player.hoursRemaining ?? 0) >= 1;
            canBuy = canAfford && (!rules?.helpfulUI || hasSpace) && hasTime;
            if (!hasTime) blockedTooltip = explainNoTime();
            else if (!hasSpace) blockedTooltip = explainNoSpace();
          }

          const isCoffeeItem = Boolean(
            item.category === 'coffee' ||
            item.subcategory === 'coffee' ||
            item.id === 'drip_coffee'
          );
          const shouldOpenCard = Boolean(
            rules?.helpfulUI ||
            rules?.usePhysicalMentalConditions ||
            rules?.versionClass === 'advanced' ||
            isCoffeeItem
          );

          const handleClick = () => {
            if (!canBuy && !shouldOpenCard) return;
            if (shouldOpenCard) {
              setModalItem(item);
            } else {
              onAction({ type: 'buy', itemId: item.id });
            }
          };

          const isBulkGrocery = Boolean(rules?.advancedStores && item.id === 'food_1week');

          return (
            <div
              key={item.id}
              data-action-target={`buy-${item.id}`}
              data-testid={`store-item-${item.id}`}
              className={`interaction-item interaction-item--clickable ${!canBuy ? 'interaction-item--disabled' : ''}`}
              onClick={handleClick}
              title={blockedTooltip}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 10px',
                cursor: 'pointer',
                opacity: canBuy ? 1 : 0.6,
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '6px',
                transition: 'all 0.15s ease',
                minHeight: '44px',
                boxSizing: 'border-box'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                {rules?.showItemImages && (
                  <img 
                    src={getItemImagePath(item.id)} 
                    alt={getItemDisplayName(item.id, item, t, !!rules?.usePhysicalMentalConditions, !!rules?.advancedStores)}
                    style={{ width: '28px', height: '28px', objectFit: 'contain', flexShrink: 0 }}
                    onError={(e) => { 
                      const target = e.target as HTMLElement;
                      target.style.display = 'none';
                      if (target.nextElementSibling) {
                        (target.nextElementSibling as HTMLElement).style.display = 'inline-block';
                      }
                    }}
                  />
                )}
                <span
                  style={{
                    display: rules?.showItemImages ? 'none' : 'inline-block',
                    fontSize: '18px',
                    lineHeight: 1,
                    flexShrink: 0
                  }}
                >
                  {isCoffeeItem ? '☕' : (item.category === 'food' ? '🍔' : (item.category === 'clothes' ? '👔' : (item.category === 'book' ? '📚' : (item.category === 'ticket' ? '🎟️' : '📦'))))}
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span style={{ fontSize: '13px', fontWeight: '500', color: '#fff', lineHeight: 1.25, overflowWrap: 'break-word' }}>
                    {getItemDisplayName(item.id, item, t, !!rules?.usePhysicalMentalConditions, !!rules?.advancedStores)}
                  </span>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', fontSize: '11px' }}>
                    {rules?.helpfulUI && alreadyOwned && (
                      <span style={{ color: '#4caf50', fontWeight: 'bold' }}>✓ {ownedCount > 1 ? `(${ownedCount})` : ''}</span>
                    )}
                    {rules?.helpfulUI && item.category === 'clothes' && (
                      <span style={{ color: '#c084fc', fontWeight: '500' }}>👔 {t('storeFront.clothesWeeks', {
                        weeks: item.weeks ?? (item.id === 'business_suit' ? 12 : 8),
                        defaultValue: `${item.weeks ?? (item.id === 'business_suit' ? 12 : 8)}w`
                      })}</span>
                    )}
                    {rules?.spaceCapping && itemSpace > 0 && (
                      <span style={{ color: !hasSpace ? '#e74c3c' : '#00e5ff' }}>📦 {itemSpace}</span>
                    )}
                  </div>
                </div>
              </div>
              <span style={{ fontSize: '13px', fontWeight: 'bold', color: canAfford ? 'var(--accent-cyan)' : '#f87171', marginInlineStart: '6px', flexShrink: 0 }}>
                ${adjustedPrice}{isBulkGrocery ? '+' : ''}
              </span>
            </div>
          );
        })}
      </div>

      {modalItem && (
        <ItemCardModal
          item={modalItem}
          player={player}
          campaign={campaign}
          rules={rules}
          economicIndex={economicIndex}
          mode="shop"
          onAction={onAction}
          onClose={() => setModalItem(null)}
        />
      )}
    </div>
  );
}
