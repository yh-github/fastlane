import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { CampaignBundle, ItemDef } from '../../../engine/dataLoader';
import { type PlayerState, type GameRules, type OwnedAppliance, calcCurioScaledLifestyle, scaleLifestylePoints } from '../../../engine/gameState';
import type { GameAction, FastFoodEatMode } from '../../../engine/actions/types';
import { calcItemPrice } from '../../../engine/economyEngine';
import { calcBulkGroceryBasePrice } from '../../../engine/actions/shoppingActions';
import { calcUsedSpace, calcHousingSpaceCap } from '../../../engine/statMath';
import { getItemDisplayName, getItemImagePath } from '../../../utils/itemUtils';
import { previewAction } from '../../../engine/actionPreview';
import { givesFastFoodSocial, supportsFastFoodCards } from '../../../engine/shoppingEngine';
import { StatModifierPills } from '../../StatModifierPills';
import { scopedTranslate } from '../../scopedTranslate';
import { DEFAULT_APPLIANCE_SPACE, getGameplayDescription } from './durableDescriptions';
import {
  buildEffectBadges,
  buildOnBuyModifiers,
  computeOwnershipSummary,
  getCardCategoryAndEmoji,
  getOutfitName,
} from './durableCard/cardMeta';
import { ShopPurchaseSection } from './durableCard/ShopPurchaseSection';
import { MaintenanceSection } from './durableCard/MaintenanceSection';
import { CurioSection, SparePartsSection, WardrobeSection } from './durableCard/SpecialItemSections';

export interface ItemCardModalProps {
  durable?: {
    id: string;
    isBook?: boolean;
    applianceData?: OwnedAppliance;
    isOwned?: boolean;
  };
  item?: ItemDef;
  player?: PlayerState;
  campaign?: CampaignBundle;
  rules?: GameRules;
  economicIndex?: number;
  mode?: 'home' | 'shop';
  priceOverride?: number;
  onAction?: (action: GameAction) => void;
  onOpenKitchen?: () => void;
  onClose: () => void;
}

export type DurableCardModalProps = ItemCardModalProps;

export const ItemCardModal: React.FC<ItemCardModalProps> = ({
  durable,
  item,
  player,
  campaign,
  rules,
  economicIndex = 0,
  mode = 'home',
  priceOverride,
  onAction,
  onOpenKitchen,
  onClose
}) => {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'itemCard');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  const isShop = mode === 'shop';
  const itemId = durable?.id || item?.id || '';
  const itemDef = item || campaign?.items.find(i => i.id === itemId);
  const isLottery = itemId === 'lottery_tickets';
  const isBulkGrocery = Boolean(rules?.advancedStores && (itemId === 'food_1week' || (itemDef?.category === 'food' && itemDef?.subcategory === 'groceries')));
  const isFastFoodCardOptionEnabled = Boolean(isShop && itemDef && supportsFastFoodCards(itemDef, rules));
  const [buyQuantity, setBuyQuantity] = useState(1);
  const [eatModeSelection, setEatModeSelection] = useState<{ itemId: string; mode: FastFoodEatMode } | null>(null);
  const defaultEatMode: FastFoodEatMode = (player?.hoursRemaining ?? 0) >= 1 ? 'dine_in' : 'quick';
  const eatMode: FastFoodEatMode = eatModeSelection?.itemId === itemId ? eatModeSelection.mode : defaultEatMode;
  const isWardrobe = itemId === 'wardrobe';
  const isSpareParts = itemId === 'spare_parts';
  const isCurio = itemId === 'knick_knack' || itemId === 'knick_knacks';
  const itemName = isWardrobe
    ? t('homeApartment.wardrobe', { defaultValue: 'Wardrobe Closet' })
    : (itemDef ? getItemDisplayName(itemDef.id, itemDef, t, !!rules?.usePhysicalMentalConditions, !!rules?.advancedStores) : itemId);
  const isBook = Boolean(durable?.isBook || itemDef?.category === 'book');
  const isCoffee = Boolean(
    itemDef?.category === 'coffee' ||
    itemDef?.subcategory === 'coffee' ||
    itemId === 'drip_coffee'
  );

  const currentAppliance = isBook
    ? undefined
    : (player?.inventory.appliances.find(a => a.id === itemId && a.isBroken) || player?.inventory.appliances.find(a => a.id === itemId));
  const isBroken = Boolean(currentAppliance ? currentAppliance.isBroken : durable?.applianceData?.isBroken);

  const knickKnacks = player?.inventory.knickKnacks || 0;
  const uninspectedKnickKnacks = player?.inventory.uninspectedKnickKnacks || 0;
  const totalCurios = knickKnacks + uninspectedKnickKnacks;

  let itemSpace = itemDef?.space ?? 0;
  if ((itemDef?.category === 'book' || durable?.isBook) && itemSpace === 0) {
    itemSpace = itemId === 'encyclopedia' ? 20 : 10;
  } else if (!itemDef && DEFAULT_APPLIANCE_SPACE[itemId]) {
    itemSpace = DEFAULT_APPLIANCE_SPACE[itemId];
  }
  const currentSpace = player ? calcUsedSpace(player, campaign, true) : 0;
  const maxSpace = player ? calcHousingSpaceCap(player, campaign) : 100;
  const hasSpace = !rules?.spaceCapping || itemSpace === 0 || (currentSpace + itemSpace <= maxSpace);

  let adjustedPrice = priceOverride ?? (itemDef ? calcItemPrice(itemDef, economicIndex) : 0);
  if (isShop && isBulkGrocery) {
    const bulkBase = calcBulkGroceryBasePrice(buyQuantity);
    adjustedPrice = calcItemPrice({ basePrice: bulkBase }, economicIndex ?? 0);
  } else if (isShop && isLottery && rules?.advancedStores) {
    adjustedPrice = (priceOverride ?? 10) * buyQuantity;
  }
  const canAfford = (player?.money ?? 0) >= adjustedPrice;

  const actionPreview = React.useMemo(() => {
    if (!isShop || !player || !itemDef || !campaign) return null;
    return previewAction(
      player,
      {
        type: 'buy',
        itemId: itemDef.id,
        quantity: buyQuantity,
        ...(isFastFoodCardOptionEnabled ? { eatMode } : {}),
        item: itemDef
      } as any,
      { campaign, rules, economicIndex }
    );
  }, [player, itemDef, campaign, rules, economicIndex, buyQuantity, isShop, isFastFoodCardOptionEnabled, eatMode]);

  const isFastFood = itemDef?.category === 'food' && itemDef?.subcategory === 'fast_food';
  const givesSocial = Boolean(itemDef && givesFastFoodSocial(itemDef, rules));
  const fastFoodMealsCount = player?.turnFlags?.fastFoodMealsThisTurn || 0;
  const isSecondFastFood = !isFastFoodCardOptionEnabled && isFastFood && givesSocial && fastFoodMealsCount >= 1;
  const requiresSitDownHour = isFastFoodCardOptionEnabled && eatMode === 'dine_in';
  const hasTime = (!isSecondFastFood && !requiresSitDownHour) || (player?.hoursRemaining ?? 0) >= 1;

  const canBuy = actionPreview
    ? actionPreview.feasible
    : canAfford && (!rules?.helpfulUI || hasSpace) && hasTime;

  const blockedKey = actionPreview?.blockedReason?.key;
  const isBlockedBySpace = blockedKey === 'action.error.notEnoughSpace' || (!actionPreview && !hasSpace);
  const isBlockedByTime = blockedKey === 'action.error.notEnoughTimeBuy' || (!actionPreview && !hasTime);
  const isBlockedByMoney = blockedKey === 'action.error.notEnoughMoney' || (!actionPreview && !canAfford);

  const { ownedCount, isOwned, ownershipDetailText } = computeOwnershipSummary({
    itemId, itemDef, durable, player, isWardrobe, isCoffee, isSpareParts, isCurio, totalCurios, rules, t,
  });

  const isNew = durable?.isBook
    ? false
    : ((currentAppliance?.condition ?? durable?.applianceData?.condition) === 'new' || (currentAppliance?.purchaseSource ?? durable?.applianceData?.purchaseSource) === 'socket_city');

  const hasAllBooks = Boolean(
    player?.inventory?.books?.includes('dictionary') &&
    player?.inventory?.books?.includes('encyclopedia') &&
    player?.inventory?.books?.includes('atlas')
  );

  const describeCondition = (): string => {
    if (isWardrobe) {
      const outfit = getOutfitName(player, t);
      return say('wardrobe', `👔 Wardrobe (${outfit})`, { outfit });
    }
    if (isCoffee) return say('freshlyBrewed', '☕ Freshly Brewed');
    if (!isOwned) return `🏬 ${t('storeFront.notOwned', { defaultValue: 'Not Owned' })}`;
    if (isSpareParts) {
      const count = player?.inventory.spareParts || 0;
      return say('spareParts', `⚙️ Spare Parts (${count})`, { count });
    }
    if (isCurio) return say('curios', `🏺 Curio Collection (${totalCurios})`, { count: totalCurios });
    if (isBroken) return `⚠️ ${say('broken', 'BROKEN')}`;
    if (isNew) return say('brandNew', '✨ Brand New');
    return durable?.isBook || itemDef?.category === 'book' ? say('book', '📚 Book') : say('used', '📦 Used');
  };
  const conditionLabel = describeCondition();

  const hasTv = player?.inventory.appliances.some(a => (a.id === 'color_tv' || a.id === 'bw_tv' || a.id === 'crt_tv' || a.id === 'plasma_tv') && !a.isBroken);
  const isVcrWithoutTv = itemId === 'vcr' && isOwned && !hasTv;

  const effectBadges = buildEffectBadges({
    itemId, itemDef, player, campaign, rules, isBook, isCoffee, isSpareParts,
    isCurio, isOwned, isBroken, hasAllBooks, totalCurios, isVcrWithoutTv, t,
  });

  const spaceCost = isSpareParts || isCurio
    ? 2
    : (isCoffee || itemDef?.category === 'food' || itemDef?.category === 'clothes' || itemDef?.category === 'ticket'
        ? (itemDef?.space ?? 0)
        : ((itemDef?.space && itemDef.space > 0) ? itemDef.space : (DEFAULT_APPLIANCE_SPACE[itemId] ?? (isBook ? 10 : 20))));
  const lifestyleVal = isVcrWithoutTv
    ? 0
    : (isCurio
        ? calcCurioScaledLifestyle(totalCurios, campaign)
        : (itemDef?.lifestyleValue ? scaleLifestylePoints(itemDef.lifestyleValue, campaign) : 0));

  const onBuyModifiers = buildOnBuyModifiers({
    itemId, itemDef, player, rules, actionPreview, isLottery, isCoffee, isCurio,
    isBulkGrocery, buyQuantity, isFastFoodCardOptionEnabled, eatMode, givesSocial, isSecondFastFood, t,
  });

  if (typeof document === 'undefined') return null;

  const { categoryLabel, fallbackEmoji } = getCardCategoryAndEmoji({
    isBook, isWardrobe, isCoffee, isSpareParts, isCurio, itemDef, t,
  });

  const isRuleDrivenKitchenAppliance = itemId === 'stove' || itemId === 'microwave' || itemId === 'freezer' || itemId === 'refrigerator' || itemId === 'dishwasher' || itemId === 'robot_vacuum';
  const desc = itemDef?.description && !isRuleDrivenKitchenAppliance
    ? t(`itemDescription.${itemId}`, { defaultValue: itemDef.description })
    : getGameplayDescription(itemId, t, rules, isBook);

  return createPortal(
    <div
      data-testid="durable-card-modal-backdrop"
      className="durable-card-modal-backdrop"
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
        padding: '12px',
        boxSizing: 'border-box'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="item-card-modal-content"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '290px',
          maxHeight: '92vh',
          overflowY: 'auto',
          borderRadius: '12px',
          border: isBroken
            ? '2px solid #ef4444'
            : `2px solid ${isNew ? '#2ecc71' : '#3498db'}`,
          boxShadow: isBroken
            ? '0 0 25px rgba(239, 68, 68, 0.4), 0 10px 30px rgba(0,0,0,0.8)'
            : (isNew
              ? '0 0 25px rgba(46, 204, 113, 0.4), 0 10px 30px rgba(0,0,0,0.8)'
              : '0 0 25px rgba(52, 152, 219, 0.4), 0 10px 30px rgba(0,0,0,0.8)'),
          background: 'linear-gradient(165deg, #161b2e 0%, #0d111d 100%)',
          padding: '10px 12px',
          color: '#fff',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}
      >
        <button
          type="button"
          data-testid="btn-close-durable-card"
          onClick={onClose}
          aria-label={t('common.close', { defaultValue: 'Close' })}
          style={{
            position: 'absolute',
            top: '6px',
            right: '8px',
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            fontSize: '18px',
            fontWeight: 'bold',
            cursor: 'pointer',
            padding: '4px',
            lineHeight: 1,
            zIndex: 10
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#ffffff')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
        >
          ✕
        </button>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingRight: '22px' }}>
          <span style={{
            fontSize: '0.66rem',
            fontWeight: 'bold',
            letterSpacing: '0.08em',
            padding: '2px 6px',
            borderRadius: '5px',
            backgroundColor: isBook ? 'rgba(155, 89, 182, 0.2)' : 'rgba(52, 152, 219, 0.2)',
            color: isBook ? '#d7bde2' : '#aed6f1',
            border: `1px solid ${isBook ? '#9b59b6' : '#3498db'}`
          }}>
            {categoryLabel}
          </span>

          <span style={{
            fontSize: '0.68rem',
            fontWeight: 'bold',
            padding: '2px 7px',
            borderRadius: '10px',
            backgroundColor: isShop
              ? (isOwned ? 'rgba(46, 204, 113, 0.2)' : 'rgba(52, 152, 219, 0.2)')
              : (isBroken
                  ? 'rgba(239, 68, 68, 0.25)'
                  : (isNew ? 'rgba(46, 204, 113, 0.2)' : 'rgba(52, 152, 219, 0.2)')),
            color: isShop
              ? (isOwned ? '#2ecc71' : '#5dade2')
              : (isBroken
                  ? '#ef4444'
                  : (isNew ? '#2ecc71' : '#5dade2')),
            border: `1px solid ${isShop ? (isOwned ? '#2ecc71' : '#3498db') : (isBroken ? '#ef4444' : (isNew ? '#2ecc71' : '#3498db'))}`
          }}>
            {isShop ? (isOwned ? say('ownedBadge', `✓ OWNED (${ownedCount})`, { count: ownedCount }) : say('forSale', '🏬 FOR SALE')) : conditionLabel}
          </span>
        </div>

        <div
          className="item-card-modal-artwork"
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '46px',
            borderRadius: '8px',
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.6)',
            flexShrink: 0
          }}
        >
          {isWardrobe ? (
            <span style={{ fontSize: '1.8rem' }}>👔</span>
          ) : (
            <>
              <img
                src={getItemImagePath(itemId)}
                alt={itemName}
                style={{
                  maxWidth: '40px',
                  maxHeight: '40px',
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.7))'
                }}
                onError={(e) => {
                  const target = e.target as HTMLElement;
                  target.style.display = 'none';
                  if (target.nextElementSibling) {
                    (target.nextElementSibling as HTMLElement).style.display = 'inline-block';
                  }
                }}
              />
              <span style={{ display: !itemDef ? 'inline-block' : 'none', fontSize: '1.8rem', lineHeight: 1 }}>
                {fallbackEmoji}
              </span>
            </>
          )}
        </div>

        <div style={{ textAlign: 'center' }}>
          <h3 className="item-card-modal-title" style={{ margin: 0, fontSize: '1.02rem', color: '#fff', fontWeight: 'bold' }}>
            {itemName}
          </h3>
          {!isOwned && !isShop && (
            <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: '1px' }}>
              {say('availableAt', 'Available at Socket City / Z-Mart')}
            </div>
          )}
          {!isShop && isBroken && (
            <div style={{ fontSize: '0.68rem', color: '#ef4444', fontWeight: 'bold', marginTop: '1px' }}>
              {say('needsRepair', '⚠️ Broken (Needs Repair)')}
            </div>
          )}
          {!isShop && isNew && (
            <div style={{ fontSize: '0.68rem', color: '#2ecc71', fontWeight: 'bold', marginTop: '1px' }}>
              {say('brandNew', '✨ Brand New')}
            </div>
          )}
        </div>

        {desc && (
          <p style={{ fontSize: '0.74rem', lineHeight: '1.35', color: '#cbd5e1', textAlign: 'center', margin: 0, padding: '0 2px' }}>
            {desc}
          </p>
        )}

        <div style={{
          background: 'rgba(0, 0, 0, 0.35)',
          padding: '8px 10px',
          borderRadius: '6px',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          flexDirection: 'column',
          gap: '5px'
        }}>
          {isShop && (
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.78rem',
              color: '#cbd5e1',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              paddingBottom: '4px'
            }}>
              <span>{say('price', 'Price:')} <strong style={{ color: canAfford ? '#34d399' : '#f87171' }}>${adjustedPrice}</strong></span>
              <span style={{ fontSize: '0.72rem', color: isOwned ? '#34d399' : '#94a3b8' }}>{ownershipDetailText}</span>
            </div>
          )}

          {(Boolean(rules?.spaceCapping && spaceCost > 0) || Boolean(lifestyleVal > 0 && rules?.usePhysicalMentalConditions)) && (
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.75rem',
              color: '#aaa',
              borderBottom: effectBadges.length > 0 ? '1px solid rgba(255,255,255,0.08)' : 'none',
              paddingBottom: '3px'
            }}>
              {rules?.spaceCapping && spaceCost > 0 ? (
                <span>{say('space', 'Space:')} <strong style={{ color: hasSpace ? '#00e5ff' : '#f87171' }}>{t('common.spaceUnits', { space: spaceCost, defaultValue: `${spaceCost} space` })}</strong></span>
              ) : <span />}
              {lifestyleVal > 0 && rules?.usePhysicalMentalConditions && (
                <span>{say('lifestyle', 'Lifestyle:')} <strong style={{ color: '#f1c40f' }}>+{lifestyleVal}</strong></span>
              )}
            </div>
          )}

          {effectBadges.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px' }}>
              {effectBadges.map((badge, idx) => (
                <span
                  key={idx}
                  style={{
                    fontSize: '0.70rem',
                    fontWeight: 'bold',
                    color: isBroken ? '#94a3b8' : (badge.isOneTime ? '#facc15' : '#2ecc71'),
                    textDecoration: isBroken ? 'line-through' : 'none',
                    background: isBroken
                      ? 'rgba(148, 163, 184, 0.1)'
                      : (badge.isOneTime ? 'rgba(250, 204, 21, 0.12)' : 'rgba(46, 204, 113, 0.12)'),
                    border: `1px solid ${isBroken ? 'rgba(148, 163, 184, 0.25)' : (badge.isOneTime ? 'rgba(250, 204, 21, 0.3)' : 'rgba(46, 204, 113, 0.3)')}`,
                    borderRadius: '4px',
                    padding: '2px 5px'
                  }}
                >
                  {badge.label}
                </span>
              ))}
              {isBroken && (
                <div style={{ fontSize: '0.68rem', color: '#f87171', fontStyle: 'italic', width: '100%', marginTop: '2px' }}>
                  {say('inactive', '⚠️ Inactive while broken')}
                </div>
              )}
            </div>
          )}
        </div>

        {isShop && (
          <div style={{
            background: 'rgba(0, 229, 255, 0.08)',
            border: '1px solid rgba(0, 229, 255, 0.25)',
            borderRadius: '8px',
            padding: '8px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px'
          }}>
            <div style={{ fontSize: '0.74rem', fontWeight: 'bold', color: '#00e5ff', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span>⚡ {t('storeFront.onBuyModifiers', { defaultValue: 'On-Purchase Modifiers (on_buy)' })}:</span>
            </div>
            {actionPreview && actionPreview.modifications.filter(m => m.stat !== 'money').length > 0 && (
              <StatModifierPills
                modifications={actionPreview.modifications.filter(m => m.stat !== 'money')}
                align="start"
                style={{ margin: '2px 0 6px 0' }}
              />
            )}
            {onBuyModifiers.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {onBuyModifiers.map((mod, i) => (
                  <span key={i} style={{
                    fontSize: '0.70rem',
                    fontWeight: 'bold',
                    color: '#e2e8f0',
                    background: 'rgba(0, 0, 0, 0.45)',
                    border: '1px solid rgba(0, 229, 255, 0.25)',
                    borderRadius: '4px',
                    padding: '2px 6px'
                  }}>
                    {mod.icon} {mod.label}
                  </span>
                ))}
              </div>
            ) : (!actionPreview || actionPreview.modifications.filter(m => m.stat !== 'money').length === 0) ? (
              <div style={{ fontSize: '0.70rem', color: '#94a3b8', fontStyle: 'italic' }}>
                {say('noModifiers', 'None (standard item / furnishing)')}
              </div>
            ) : null}
          </div>
        )}

        {isShop ? (
          <ShopPurchaseSection
            itemId={itemId}
            player={player}
            rules={rules}
            economicIndex={economicIndex}
            adjustedPrice={adjustedPrice}
            isBulkGrocery={isBulkGrocery}
            isLottery={isLottery}
            buyQuantity={buyQuantity}
            onBuyQuantityChange={setBuyQuantity}
            onBuyQuantitySet={setBuyQuantity}
            isFastFoodCardOptionEnabled={isFastFoodCardOptionEnabled}
            eatMode={eatMode}
            onEatModeChange={(mode) => setEatModeSelection({ itemId, mode })}
            canBuy={canBuy}
            isBlockedByMoney={isBlockedByMoney}
            isBlockedBySpace={isBlockedBySpace}
            isBlockedByTime={isBlockedByTime}
            onAction={onAction}
            onClose={onClose}
          />
        ) : isBroken && isOwned ? (
          <MaintenanceSection
            itemId={itemId}
            player={player}
            campaign={campaign}
            rules={rules}
            economicIndex={economicIndex}
            onAction={onAction}
            onClose={onClose}
          />
        ) : isSpareParts ? (
          <SparePartsSection player={player} rules={rules} onAction={onAction} onClose={onClose} />
        ) : isCurio ? (
          <CurioSection
            knickKnacks={knickKnacks}
            uninspectedKnickKnacks={uninspectedKnickKnacks}
            campaign={campaign}
            onAction={onAction}
            onClose={onClose}
          />
        ) : isWardrobe ? (
          <WardrobeSection player={player} onAction={onAction} />
        ) : null}

        {rules?.enableCookingSystem && isOwned && (itemId === 'stove' || itemId === 'microwave' || itemId === 'refrigerator' || itemId === 'freezer' || itemId === 'dishwasher') && onOpenKitchen && (
          <button
            type="button"
            data-testid="btn-durable-open-kitchen"
            onClick={() => {
              onClose();
              onOpenKitchen();
            }}
            style={{
              padding: '8px 14px',
              background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
              border: '1px solid #10b981',
              borderRadius: '6px',
              color: '#fff',
              fontWeight: 'bold',
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              boxShadow: '0 2px 6px rgba(5, 150, 105, 0.4)',
              width: '100%',
              marginTop: '4px'
            }}
          >
            <span>🍳</span>
            <span>{t('homeRelax.btnKitchen', { defaultValue: 'Open Kitchen & Meal Prep' })}</span>
          </button>
        )}

        <button
          onClick={onClose}
          style={{
            padding: '7px 12px',
            backgroundColor: '#334155',
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            fontWeight: 'bold',
            fontSize: '0.78rem',
            cursor: 'pointer',
            transition: 'background-color 0.2s',
            marginTop: '2px'
          }}
        >
          ✕ {isShop ? t('common.close', { defaultValue: 'Back to Shop' }) : t('homeRelax.backToApartment', { defaultValue: 'Back to Apartment' })}
        </button>
      </div>
    </div>,
    document.body
  );
};

export const DurableCardModal = ItemCardModal;
export default ItemCardModal;
