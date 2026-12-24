import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { type CampaignBundle, getCampaignShopItemIds } from '../../../engine/dataLoader';
import type { PlayerState, GameRules, OwnedAppliance } from '../../../engine/gameState';
import { getClothesSwitchingRule } from '../../../engine/rules';
import { getRobotVacuumStatus } from '../../../engine/statMath';
import { scopedTranslate } from '../../scopedTranslate';
import { getOutfitName } from './durableCard/cardMeta';

export interface ApplianceSlotDef {
  slotId: string;
  candidateIds: string[];
  fallbackId: string;
  defaultName: string;
  emptyLabelKey?: string;
}

const BASE_APPLIANCE_SLOTS: ApplianceSlotDef[] = [
  { slotId: 'refrigerator', candidateIds: ['refrigerator'], fallbackId: 'refrigerator', defaultName: 'Refrigerator' },
  { slotId: 'freezer', candidateIds: ['freezer'], fallbackId: 'freezer', defaultName: 'Freezer' },
  { slotId: 'stove', candidateIds: ['stove'], fallbackId: 'stove', defaultName: 'Stove' },
  { slotId: 'microwave', candidateIds: ['microwave'], fallbackId: 'microwave', defaultName: 'Microwave' },
  { slotId: 'tv', candidateIds: ['plasma_tv', 'crt_tv', 'color_tv', 'bw_tv'], fallbackId: 'color_tv', defaultName: 'TV', emptyLabelKey: 'item.tv' },
  { slotId: 'stereo', candidateIds: ['stereo', '8track'], fallbackId: 'stereo', defaultName: 'Stereo', emptyLabelKey: 'item.stereo' },
  { slotId: 'vcr', candidateIds: ['vcr'], fallbackId: 'vcr', defaultName: 'VCR' },
  { slotId: 'computer', candidateIds: ['computer'], fallbackId: 'computer', defaultName: 'Computer' },
  { slotId: 'hot_tub', candidateIds: ['hot_tub'], fallbackId: 'hot_tub', defaultName: 'Hot Tub' }
];

const DEFAULT_BOOKS = ['dictionary', 'encyclopedia', 'atlas'];

export interface ApartmentFurnishingsProps {
  player: PlayerState;
  campaign?: CampaignBundle;
  rules?: GameRules;
  onInspectDurable: (durable: {
    id: string;
    isBook?: boolean;
    applianceData?: OwnedAppliance;
    isOwned?: boolean;
  }) => void;
  onOpenInventory?: (section?: string) => void;
  className?: string;
  style?: React.CSSProperties;
}

export const ApartmentFurnishings: React.FC<ApartmentFurnishingsProps> = ({
  player,
  campaign,
  rules,
  onInspectDurable,
  onOpenInventory,
  className,
  style
}) => {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'furnishings');
  const spareParts = player.inventory?.spareParts || 0;

  // Group appliances so each unique ID has an entry, prioritizing broken copy if any is broken
  const uniqueApplianceIds = useMemo(() => Array.from(new Set(player.inventory?.appliances?.map(a => a.id) || [])), [player.inventory?.appliances]);
  const uniqueAppliances = useMemo(() => uniqueApplianceIds.map(id => {
    const matching = player.inventory?.appliances?.filter(a => a.id === id) || [];
    const hasAnyNew = matching.some(a => a.condition === 'new' || a.purchaseSource === 'socket_city');
    const brokenCopy = matching.find(a => a.isBroken);
    const first = brokenCopy || matching[0];
    return {
      ...first,
      condition: (hasAnyNew ? 'new' : 'used') as 'new' | 'used',
      isBroken: Boolean(brokenCopy)
    };
  }), [uniqueApplianceIds, player.inventory?.appliances]);

  const ownedBooks = useMemo(() => player.inventory?.books || [], [player.inventory?.books]);
  const shopItemIds = useMemo(() => getCampaignShopItemIds(campaign), [campaign]);

  const applianceSlots = useMemo(() => {
    const standardCandidateIds = new Set<string>();
    const scopedBaseSlots = BASE_APPLIANCE_SLOTS.map(slot => {
      slot.candidateIds.forEach(id => standardCandidateIds.add(id));
      if (!shopItemIds) return slot;
      const stockedCandidate = slot.candidateIds.find(id => shopItemIds.has(id));
      return stockedCandidate ? { ...slot, fallbackId: stockedCandidate } : slot;
    });

    const ownedSet = new Set(uniqueApplianceIds);
    const customSlots: ApplianceSlotDef[] = (campaign?.items || [])
      .filter(i => i.category === 'appliance' && !standardCandidateIds.has(i.id) && (!shopItemIds || shopItemIds.has(i.id) || ownedSet.has(i.id)))
      .map(i => ({
        slotId: i.id,
        candidateIds: [i.id],
        fallbackId: i.id,
        defaultName: i.name
      }));

    return [...scopedBaseSlots, ...customSlots];
  }, [campaign?.items, shopItemIds, uniqueApplianceIds]);

  const allBookIds = useMemo(() => Array.from(new Set([
    ...DEFAULT_BOOKS,
    ...(campaign?.items?.filter(i => i.category === 'book' && (!shopItemIds || shopItemIds.has(i.id) || ownedBooks.includes(i.id))).map(i => i.id) || [])
  ])), [campaign?.items, shopItemIds, ownedBooks]);

  return (
    <div 
      className={`apartment-furnishings-showcase ${className || ''}`}
      data-testid="apartment-furnishings"
      aria-label={t('homeRelax.durablesShowcase', { defaultValue: 'Apartment Furnishings & Belongings' })}
      style={{
        background: 'transparent',
        borderRadius: '0',
        border: 'none',
        padding: '0',
        margin: '0',
        boxShadow: 'none',
        flex: '1 1 auto',
        height: '100%',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        boxSizing: 'border-box',
        ...style
      }}
    >

      <div 
        className="apartment-furnishings-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(58px, 1fr))',
          gap: '4px',
          justifyItems: 'center',
          alignContent: 'start',
          overflowY: 'auto',
          padding: '2px',
          flex: '1 1 auto',
          minHeight: 0,
          height: '100%'
        }}
      >
        {/* Appliances */}
        {applianceSlots.map((slot) => {
          const ownedApp = slot.candidateIds
            .map(cId => uniqueAppliances.find(a => a.id === cId))
            .find(Boolean);
          const isOwned = Boolean(ownedApp);
          const activeItemId = ownedApp ? ownedApp.id : slot.fallbackId;
          const itemDef = campaign?.items?.find(i => i.id === activeItemId);

          let itemName = '';
          if (isOwned) {
            itemName = itemDef ? t(`item.${itemDef.id}`, { defaultValue: itemDef.name }) : activeItemId;
          } else {
            itemName = slot.emptyLabelKey
              ? t(slot.emptyLabelKey, { defaultValue: slot.defaultName })
              : (itemDef ? t(`item.${itemDef.id}`, { defaultValue: itemDef.name }) : slot.defaultName);
          }

          const isNew = ownedApp ? (ownedApp.condition === 'new' || ownedApp.purchaseSource === 'socket_city') : false;
          const isBroken = Boolean(ownedApp?.isBroken);
          const vacuumStatus = (activeItemId === 'robot_vacuum' && isOwned && !isBroken)
            ? getRobotVacuumStatus(player, campaign, rules)
            : null;
          const isVacuumBlocked = Boolean(vacuumStatus?.isBlocked);
          const vacuumBlockedReason = vacuumStatus
            ? (vacuumStatus.isMessBlocked && vacuumStatus.isSpaceBlocked
                ? say('vacuumBoth', 'Mess > 20 & < 5 free space')
                : vacuumStatus.isMessBlocked
                  ? say('vacuumMess', 'Mess > 20')
                  : say('vacuumSpace', 'Needs ≥ 5 free space'))
            : '';
          const describeItem = (): string => {
            const item = itemName;
            if (!isOwned) return say('unowned', `${item} (Unowned — Available at Socket City/Z-Mart)`, { item });
            if (isBroken) return say('brokenItem', `${item} (BROKEN — Needs Repair) — Click to maintain`, { item });
            if (isVacuumBlocked) return say('blockedItem', `${item} (BLOCKED — ${vacuumBlockedReason}) — Click to inspect`, { item, reason: vacuumBlockedReason });
            return isNew
              ? say('newItem', `${item} (New) — Click to inspect`, { item })
              : say('usedItem', `${item} (Used) — Click to inspect`, { item });
          };
          const testId = isOwned ? `durable-card-${activeItemId}` : (slot.slotId === 'tv' ? 'durable-card-tv' : `durable-card-${slot.slotId}`);

          return (
            <div
              key={slot.slotId}
              data-testid={testId}
              className="durable-card-item"
              onClick={() => onInspectDurable({
                id: activeItemId,
                isBook: false,
                applianceData: ownedApp,
                isOwned
              })}
              title={describeItem()}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                width: '58px',
                height: '62px',
                background: isOwned 
                  ? (isBroken
                      ? 'rgba(239, 68, 68, 0.22)'
                      : (isVacuumBlocked ? 'rgba(245, 158, 11, 0.22)' : 'rgba(0, 0, 0, 0.45)')) 
                  : 'rgba(255, 255, 255, 0.05)',
                border: isOwned 
                  ? (isBroken
                      ? '1.5px solid #ef4444'
                      : (isVacuumBlocked ? '1.5px solid #f59e0b' : `1.5px solid ${isNew ? '#2ecc71' : '#3498db'}`))
                  : '1.5px dashed rgba(255, 255, 255, 0.35)',
                borderRadius: '8px',
                cursor: 'pointer',
                boxShadow: isOwned 
                  ? (isBroken
                      ? '0 0 10px rgba(239, 68, 68, 0.5)'
                      : (isVacuumBlocked
                          ? '0 0 10px rgba(245, 158, 11, 0.45)'
                          : (isNew ? '0 0 8px rgba(46, 204, 113, 0.25)' : '0 0 8px rgba(52, 152, 219, 0.25)')))
                  : 'none',
                opacity: isOwned ? 1 : 0.8,
                transition: 'all 0.15s ease',
                position: 'relative',
                padding: '4px 2px',
                boxSizing: 'border-box'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px) scale(1.04)';
                if (isOwned) {
                  e.currentTarget.style.boxShadow = isBroken 
                    ? '0 0 16px rgba(239, 68, 68, 0.8)' 
                    : (isVacuumBlocked
                        ? '0 0 16px rgba(245, 158, 11, 0.8)'
                        : (isNew 
                          ? '0 0 12px rgba(46, 204, 113, 0.5)' 
                          : '0 0 12px rgba(52, 152, 219, 0.5)'));
                } else {
                  e.currentTarget.style.opacity = '1';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'none';
                if (isOwned) {
                  e.currentTarget.style.boxShadow = isBroken 
                    ? '0 0 10px rgba(239, 68, 68, 0.5)' 
                    : (isVacuumBlocked
                        ? '0 0 10px rgba(245, 158, 11, 0.45)'
                        : (isNew 
                          ? '0 0 8px rgba(46, 204, 113, 0.25)' 
                          : '0 0 8px rgba(52, 152, 219, 0.25)'));
                } else {
                  e.currentTarget.style.opacity = '0.8';
                }
              }}
            >
              <img
                src={activeItemId === 'crt_tv' ? '/assets/raw_images/color_tv.png' : `/assets/raw_images/${activeItemId}.png`}
                alt={itemName}
                className="durable-card-item__img"
                style={{
                  width: '32px',
                  height: '32px',
                  objectFit: 'contain',
                  filter: isOwned 
                    ? (isBroken ? 'drop-shadow(0 2px 4px rgba(239,68,68,0.8)) sepia(30%)' : 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))') 
                    : 'grayscale(100%) brightness(1.2) contrast(0.9) drop-shadow(0 2px 4px rgba(0,0,0,0.5))'
                }}
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
              <span 
                className="durable-card-item__label"
                style={{
                  fontSize: '0.60rem',
                  color: isOwned ? '#e2e8f0' : '#94a3b8',
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '52px',
                  marginTop: '2px'
                }}
              >
                {itemName}
              </span>
              {isOwned && (
                isBroken ? (
                  <span style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    background: '#dc2626',
                    color: '#ffffff',
                    fontSize: '0.50rem',
                    fontWeight: 'bold',
                    letterSpacing: '0.04em',
                    padding: '1px 4px',
                    borderRadius: '4px',
                    boxShadow: '0 2px 5px rgba(0,0,0,0.8)',
                    zIndex: 2,
                    border: '1px solid #f87171'
                  }}>
                    {say('broken', 'BROKEN')}
                  </span>
                ) : isVacuumBlocked ? (
                  <span
                    data-testid="robot-vacuum-blocked-badge"
                    style={{
                      position: 'absolute',
                      top: '-4px',
                      right: '-4px',
                      background: '#f59e0b',
                      color: '#000000',
                      fontSize: '0.48rem',
                      fontWeight: 800,
                      letterSpacing: '0.03em',
                      padding: '1px 4px',
                      borderRadius: '4px',
                      boxShadow: '0 2px 5px rgba(0,0,0,0.8)',
                      zIndex: 2,
                      border: '1px solid #fde68a'
                    }}
                  >
                    ⚠️ {say('clutter', 'CLUTTER')}
                  </span>
                ) : (
                  <span style={{
                    position: 'absolute',
                    top: '2px',
                    right: '3px',
                    fontSize: '0.62rem'
                  }}>
                    {isNew ? '✨' : '📦'}
                  </span>
                )
              )}
            </div>
          );
        })}

        {/* Books */}
        {allBookIds.map((bId) => {
          const isOwned = ownedBooks.includes(bId);
          const itemDef = campaign?.items?.find(i => i.id === bId);
          const bookName = itemDef ? t(`item.${itemDef.id}`, { defaultValue: itemDef.name }) : bId;

          return (
            <div
              key={bId}
              data-testid={`durable-card-${bId}`}
              className="durable-card-item"
              onClick={() => onInspectDurable({
                id: bId,
                isBook: true,
                isOwned
              })}
              title={isOwned 
                ? say('ownedBook', `${bookName} (Book) — Click to inspect`, { book: bookName })
                : say('unownedBook', `${bookName} (Book, Unowned — Available at Socket City/Z-Mart)`, { book: bookName })}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                width: '58px',
                height: '62px',
                background: isOwned ? 'rgba(0, 0, 0, 0.45)' : 'rgba(255, 255, 255, 0.05)',
                border: isOwned ? '1.5px solid #9b59b6' : '1.5px dashed rgba(255, 255, 255, 0.35)',
                borderRadius: '8px',
                cursor: 'pointer',
                boxShadow: isOwned ? '0 0 8px rgba(155, 89, 182, 0.25)' : 'none',
                opacity: isOwned ? 1 : 0.8,
                transition: 'all 0.15s ease',
                position: 'relative',
                padding: '4px 2px',
                boxSizing: 'border-box'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px) scale(1.04)';
                if (isOwned) {
                  e.currentTarget.style.boxShadow = '0 0 12px rgba(155, 89, 182, 0.5)';
                } else {
                  e.currentTarget.style.opacity = '1';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'none';
                if (isOwned) {
                  e.currentTarget.style.boxShadow = '0 0 8px rgba(155, 89, 182, 0.25)';
                } else {
                  e.currentTarget.style.opacity = '0.8';
                }
              }}
            >
              <img
                src={`/assets/raw_images/${bId}.png`}
                alt={bookName}
                className="durable-card-item__img"
                style={{
                  width: '32px',
                  height: '32px',
                  objectFit: 'contain',
                  filter: isOwned 
                    ? 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))' 
                    : 'grayscale(100%) brightness(1.2) contrast(0.9) drop-shadow(0 2px 4px rgba(0,0,0,0.5))'
                }}
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
              <span 
                className="durable-card-item__label"
                style={{
                  fontSize: '0.60rem',
                  color: isOwned ? '#e2e8f0' : '#94a3b8',
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '52px',
                  marginTop: '2px'
                }}
              >
                {bookName}
              </span>
              {isOwned && (
                <span style={{
                  position: 'absolute',
                  top: '2px',
                  right: '3px',
                  fontSize: '0.62rem'
                }}>
                  📚
                </span>
              )}
            </div>
          );
        })}

        {/* Wardrobe (Clothes) */}
        {(() => {
          const clothesRule = getClothesSwitchingRule(rules);
          if (clothesRule === 'autoBest') return null;

          const casualWks = player.inventory?.casualClothesWeeks || 0;
          const dressWks = player.inventory?.dressClothesWeeks || 0;
          const businessWks = player.inventory?.businessClothesWeeks || 0;
          const totalClothes = casualWks + dressWks + businessWks;
          const outfit = getOutfitName(player, t);

          return (
            <div
              key="wardrobe"
              data-testid="durable-card-wardrobe"
              className="durable-card-item"
              onClick={() => {
                onInspectDurable({
                  id: 'wardrobe',
                  isBook: false,
                  isOwned: totalClothes > 0
                });
              }}
              title={say('wardrobeTooltip', `Wardrobe Closet\nCurrently wearing: ${outfit}\nClick to manage wardrobe.`, { outfit })}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                width: '58px',
                height: '62px',
                background: totalClothes > 0 ? 'rgba(0, 0, 0, 0.45)' : 'rgba(0, 0, 0, 0.25)',
                border: totalClothes > 0 ? '1.5px solid #a855f7' : '1.5px dashed rgba(255, 255, 255, 0.2)',
                borderRadius: '8px',
                cursor: 'pointer',
                boxShadow: totalClothes > 0 ? '0 0 8px rgba(168, 85, 247, 0.25)' : 'none',
                opacity: totalClothes > 0 ? 1 : 0.6,
                transition: 'all 0.15s ease',
                position: 'relative',
                padding: '4px 2px',
                boxSizing: 'border-box'
              }}
            >
              <span style={{ fontSize: '20px' }}>
                👔
              </span>
              <span 
                className="durable-card-item__label"
                style={{
                  fontSize: '0.60rem',
                  color: '#e2e8f0',
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '52px',
                  marginTop: '2px'
                }}
              >
                {say('wardrobe', 'Wardrobe')}
              </span>
              <span style={{
                position: 'absolute',
                top: '-4px',
                right: '-4px',
                background: '#a855f7',
                color: '#fff',
                fontSize: '0.52rem',
                fontWeight: 'bold',
                padding: '1px 4px',
                borderRadius: '8px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.5)',
                border: '1px solid #c084fc',
                textTransform: 'capitalize'
              }}>
                {outfit}
              </span>
            </div>
          );
        })()}

        {/* Knick Knacks (Curios) */}
        {(() => {
          const knickKnacks = player.inventory?.knickKnacks || 0;
          const uninspected = player.inventory?.uninspectedKnickKnacks || 0;
          const totalCurios = knickKnacks + uninspected;
          const isOwned = totalCurios > 0;

          if (rules?.pawnRummageBins === false && !isOwned) {
            return null;
          }

          const curioTooltip = isOwned
            ? (uninspected > 0 && knickKnacks > 0
                ? t('homeRelax.curiosShelfMixedTitle', {
                    total: totalCurios,
                    knickKnacks,
                    uninspected,
                    space: totalCurios * 2,
                    defaultValue: `Curios & Knick-Knacks\nYou have ${totalCurios} curios (${knickKnacks} on display, ${uninspected} pending weekend appraisal) · ${totalCurios * 2} space.\nClick to view Curios in Status.`
                  })
                : (uninspected > 0
                    ? t('homeRelax.curiosShelfPendingTitle', {
                        count: uninspected,
                        space: uninspected * 2,
                        defaultValue: `Curios & Knick-Knacks\nYou have ${uninspected} curio(s) pending weekend appraisal (${uninspected * 2} space).\nClick to view Curios in Status.`
                      })
                    : t('homeRelax.curiosShelfTitle', {
                        count: knickKnacks,
                        space: knickKnacks * 2,
                        defaultValue: `Curios & Knick-Knacks\nYou have ${knickKnacks} on display (${knickKnacks * 2} space).\nClick to view Curios in Status.`
                      })))
            : t('homeRelax.curiosShelfEmptyTitle', {
                defaultValue: 'Curios Shelf\nFind curios rummaging at the Pawn Shop to build lifestyle synergy.'
              });

          return (
            <div
              key="knick_knack"
              data-testid="durable-card-knick_knack"
              className="durable-card-item"
              onClick={() => {
                if (onOpenInventory) {
                  onOpenInventory('curios');
                } else {
                  onInspectDurable({
                    id: 'knick_knack',
                    isBook: false,
                    isOwned
                  });
                }
              }}
              title={curioTooltip}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                width: '58px',
                height: '62px',
                background: isOwned ? 'rgba(0, 0, 0, 0.45)' : 'rgba(0, 0, 0, 0.25)',
                border: isOwned ? '1.5px solid #f1c40f' : '1.5px dashed rgba(255, 255, 255, 0.2)',
                borderRadius: '8px',
                cursor: (isOwned || onOpenInventory) ? 'pointer' : 'default',
                boxShadow: isOwned ? '0 0 8px rgba(241, 196, 15, 0.25)' : 'none',
                opacity: isOwned ? 1 : 0.45,
                transition: 'all 0.15s ease',
                position: 'relative',
                padding: '4px 2px',
                boxSizing: 'border-box'
              }}
            >
              <span style={{ fontSize: '20px', filter: isOwned ? 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))' : 'grayscale(100%) opacity(0.35)' }}>
                🏺
              </span>
              <span 
                className="durable-card-item__label"
                style={{
                  fontSize: '0.60rem',
                  color: isOwned ? '#e2e8f0' : '#718096',
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '52px',
                  marginTop: '2px'
                }}
              >
                {say('curios', 'Curios')}
              </span>
              {isOwned && (
                <span style={{
                  position: 'absolute',
                  top: '-4px',
                  right: '-4px',
                  background: uninspected > 0 && knickKnacks === 0 ? '#0284c7' : '#f1c40f',
                  color: uninspected > 0 && knickKnacks === 0 ? '#fff' : '#000',
                  fontSize: '0.55rem',
                  fontWeight: 'bold',
                  padding: '2px 5px',
                  borderRadius: '8px',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.5)',
                  border: uninspected > 0 && knickKnacks === 0 ? '1px solid #38bdf8' : '1px solid #d4ac0d'
                }}>
                  {uninspected > 0 && knickKnacks === 0 ? `x${totalCurios} 📦` : (uninspected > 0 ? `x${totalCurios} (${uninspected}📦)` : `x${totalCurios}`)}
                </span>
              )}
            </div>
          );
        })()}

        {/* Box of Spare Parts */}
        {(rules?.pawnRummageBins !== false || (player.inventory?.spareParts || 0) > 0) && (
          <div
            data-testid="durable-card-spare_parts"
            className="durable-card-item"
            onClick={() => onInspectDurable({
              id: 'spare_parts',
              isBook: false,
              isOwned: (player.inventory?.spareParts || 0) > 0
            })}
            title={say(
              'partsTooltip',
              `Box of Spare Parts\nYou have ${spareParts} boxes (${spareParts * 2} space).\nClick to tinker, inspect, or discard.`,
              { boxes: spareParts, space: spareParts * 2 }
            )}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              width: '58px',
              height: '62px',
              background: (player.inventory?.spareParts || 0) > 0 ? 'rgba(0, 0, 0, 0.45)' : 'rgba(0, 0, 0, 0.25)',
              border: (player.inventory?.spareParts || 0) > 0 ? '1.5px solid #38bdf8' : '1.5px dashed rgba(255, 255, 255, 0.2)',
              borderRadius: '8px',
              cursor: (player.inventory?.spareParts || 0) > 0 ? 'pointer' : 'default',
              boxShadow: (player.inventory?.spareParts || 0) > 0 ? '0 0 8px rgba(56, 189, 248, 0.25)' : 'none',
              opacity: (player.inventory?.spareParts || 0) > 0 ? 1 : 0.45,
              transition: 'all 0.15s ease',
              position: 'relative',
              padding: '4px 2px',
              boxSizing: 'border-box'
            }}
          >
            <span style={{ fontSize: '20px', filter: (player.inventory?.spareParts || 0) > 0 ? 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))' : 'grayscale(100%) opacity(0.35)' }}>
              ⚙️
            </span>
            <span 
              className="durable-card-item__label"
              style={{
                fontSize: '0.60rem',
                color: (player.inventory?.spareParts || 0) > 0 ? '#e2e8f0' : '#718096',
                textAlign: 'center',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '52px',
                marginTop: '2px'
              }}
            >
              {say('parts', 'Parts')}
            </span>
            {(player.inventory?.spareParts || 0) > 0 && (
              <span style={{
                position: 'absolute',
                top: '-4px',
                right: '-4px',
                background: '#38bdf8',
                color: '#000',
                fontSize: '0.55rem',
                fontWeight: 'bold',
                padding: '2px 5px',
                borderRadius: '8px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.5)',
                border: '1px solid #0284c7'
              }}>
                x{player.inventory?.spareParts}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
