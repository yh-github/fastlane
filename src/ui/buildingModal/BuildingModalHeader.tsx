import React from 'react';
import { useTranslation } from 'react-i18next';
import type { BuildingDef, CampaignBundle } from '../../engine/dataLoader';
import type { PlayerState } from '../../engine/gameState';
import type { ViewRules } from '../../hooks/useDisplaySettings';
import { calcEffectiveRobberyChance } from '../../engine/statMath';
import { SpeechBubble } from '../SpeechBubble';

interface BuildingWindowBarProps {
  modalMargin: number;
  measuredRect: { width: number; height: number; left: number; top: number };
  copiedNotification: boolean;
  hasCustomLayout: boolean;
  onMarginChange: (delta: number) => void;
  onCopyLayoutSpec: () => void;
  onResetLayout: () => void;
}

export function BuildingWindowBar({
  modalMargin,
  measuredRect,
  copiedNotification,
  hasCustomLayout,
  onMarginChange,
  onCopyLayoutSpec,
  onResetLayout,
}: BuildingWindowBarProps) {
  const { t } = useTranslation();

  return (
    <div
      className="building-modal__window-bar"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        position: 'absolute',
        top: '12px',
        right: '48px',
        zIndex: 65,
        userSelect: 'none'
      }}
    >
      <div
        data-testid="modal-margin-stepper"
        style={{
          background: 'rgba(0, 0, 0, 0.55)',
          border: '1px solid rgba(0, 229, 255, 0.4)',
          borderRadius: '6px',
          color: '#a5f3fc',
          fontFamily: 'monospace',
          fontSize: '10px',
          fontWeight: 'bold',
          padding: '2px 5px',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          boxShadow: '0 2px 6px rgba(0,0,0,0.5)'
        }}
      >
        <span>{t('buildingModal.marginLabel', { defaultValue: 'Margin' })}:</span>
        <button
          type="button"
          data-testid="btn-margin-minus"
          onClick={() => onMarginChange(-1)}
          title={t('buildingModal.marginLess', { defaultValue: 'Decrease margin' })}
          style={{
            background: 'rgba(255, 255, 255, 0.1)',
            border: '1px solid rgba(255, 255, 255, 0.25)',
            color: '#fff',
            borderRadius: '3px',
            width: '16px',
            height: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: '11px',
            fontWeight: 'bold',
            padding: 0
          }}
        >
          -
        </button>
        <span data-testid="margin-value-display" style={{ minWidth: '22px', textAlign: 'center', color: '#38bdf8' }}>{modalMargin}px</span>
        <button
          type="button"
          data-testid="btn-margin-plus"
          onClick={() => onMarginChange(1)}
          title={t('buildingModal.marginMore', { defaultValue: 'Increase margin' })}
          style={{
            background: 'rgba(255, 255, 255, 0.1)',
            border: '1px solid rgba(255, 255, 255, 0.25)',
            color: '#fff',
            borderRadius: '3px',
            width: '16px',
            height: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: '11px',
            fontWeight: 'bold',
            padding: 0
          }}
        >
          +
        </button>
      </div>

      <button
        data-testid="modal-dimension-readout"
        onClick={onCopyLayoutSpec}
        title={t('buildingModal.copyCoordsTooltip', { defaultValue: 'Click to copy coordinates & dimensions to clipboard' })}
        style={{
          background: 'rgba(0, 0, 0, 0.5)',
          border: '1px solid rgba(0, 229, 255, 0.4)',
          borderRadius: '6px',
          color: '#a5f3fc',
          fontFamily: 'monospace',
          fontSize: '10px',
          fontWeight: 'bold',
          padding: '3px 8px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          boxShadow: '0 2px 6px rgba(0,0,0,0.5)'
        }}
      >
        <span>📐</span>
        <span>{`W:${measuredRect.width}px H:${measuredRect.height}px | X:${measuredRect.left}px Y:${measuredRect.top}px`}</span>
        {copiedNotification && <span style={{ color: '#34d399', marginInlineStart: '4px' }}>{t('buildingModal.copied', { defaultValue: '✓ Copied!' })}</span>}
      </button>

      {hasCustomLayout && (
        <button
          data-testid="btn-reset-modal-layout"
          onClick={onResetLayout}
          title={t('buildingModal.resetTooltip', { defaultValue: 'Reset window size and position to defaults' })}
          style={{
            background: 'rgba(239, 68, 68, 0.2)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            borderRadius: '6px',
            color: '#fca5a5',
            fontSize: '10px',
            fontWeight: 'bold',
            padding: '3px 8px',
            cursor: 'pointer'
          }}
        >
          {t('buildingModal.reset', { defaultValue: '↺ Reset' })}
        </button>
      )}
    </div>
  );
}

interface BuildingModalHeaderProps {
  building: BuildingDef;
  buildingTitle: string;
  currentFace: string;
  clerkMessage: string;
  shouldShowSpeechBubble: boolean;
  player: PlayerState;
  campaign: CampaignBundle;
  rules: ViewRules;
  turn: number;
  livesHere: boolean;
  isDragging: boolean;
  educationTab: 'available' | 'tree';
  bankTab: 'banking' | 'stocks' | 'loans';
  hasPendingMiniGame: boolean;
  onEducationTabChange: (tab: 'available' | 'tree') => void;
  onBankTabChange: (tab: 'banking' | 'stocks' | 'loans') => void;
  onOpenBroker: () => void;
  onHeaderPointerDown?: (e: React.PointerEvent) => void;
  onClose: () => void;
  onOpenBreakInModal: () => void;
  onOpenPantryModal: () => void;
}

export function BuildingModalHeader({
  building,
  buildingTitle,
  currentFace,
  clerkMessage,
  shouldShowSpeechBubble,
  player,
  campaign,
  rules,
  turn,
  livesHere,
  isDragging,
  educationTab,
  bankTab,
  hasPendingMiniGame,
  onEducationTabChange,
  onBankTabChange,
  onOpenBroker,
  onHeaderPointerDown,
  onClose,
  onOpenBreakInModal,
  onOpenPantryModal,
}: BuildingModalHeaderProps) {
  const { t } = useTranslation();

  return (
    <>
      {building.archetype === 'education' && (
        <div className="building-modal__tab-ears" data-testid="university-tab-ears">
          <button
            type="button"
            data-testid="tab-ear-available"
            className={`building-modal__tab-ear ${educationTab === 'available' ? 'building-modal__tab-ear--active' : ''}`}
            onClick={() => onEducationTabChange('available')}
          >
            🎓 {t('university.tabAvailable', { defaultValue: 'Available Classes' })}
          </button>
          <button
            type="button"
            data-testid="tab-ear-tree"
            className={`building-modal__tab-ear ${educationTab === 'tree' ? 'building-modal__tab-ear--active' : ''}`}
            onClick={() => onEducationTabChange('tree')}
          >
            🌳 {t('university.tabTree', { defaultValue: 'Class Tree' })}
          </button>
        </div>
      )}

      {building.archetype === 'bank' && (
        <div className="building-modal__tab-ears" data-testid="bank-tab-ears">
          <button
            type="button"
            data-testid="tab-ear-banking"
            className={`building-modal__tab-ear ${bankTab === 'banking' ? 'building-modal__tab-ear--active' : ''}`}
            onClick={() => onBankTabChange('banking')}
          >
            🏦 {t('bank.tabBanking', { defaultValue: 'Bank' })}
          </button>
          {(!campaign || !campaign.stocks || campaign.stocks.length > 0) && (
            <button
              type="button"
              data-testid="tab-ear-stocks"
              className={`building-modal__tab-ear ${bankTab === 'stocks' ? 'building-modal__tab-ear--active' : ''}`}
              onClick={() => {
                if (bankTab !== 'stocks') {
                  onOpenBroker();
                }
                onBankTabChange('stocks');
              }}
            >
              📈 {t('bank.tabStocks', { defaultValue: 'Stocks' })}
            </button>
          )}
          <button
            type="button"
            data-testid="tab-ear-loans"
            className={`building-modal__tab-ear ${bankTab === 'loans' ? 'building-modal__tab-ear--active' : ''}`}
            onClick={() => onBankTabChange('loans')}
          >
            📝 {t('bank.tabLoans', { defaultValue: 'Loans' })}
          </button>
        </div>
      )}

      {!hasPendingMiniGame && (
        <button className="building-modal__close" onClick={onClose}>&times;</button>
      )}

      <div
        className="building-modal__header"
        onPointerDown={rules?.allowWindowMoveResize ? onHeaderPointerDown : undefined}
        style={{
          cursor: rules?.allowWindowMoveResize ? (isDragging ? 'grabbing' : 'grab') : 'default'
        }}
        title={rules?.allowWindowMoveResize ? t('buildingModal.dragTooltip', { defaultValue: 'Click and drag header to move location window' }) : undefined}
      >
        <div className="building-modal__face" style={{ position: 'relative' }}>
          {currentFace}
          {clerkMessage && shouldShowSpeechBubble && <SpeechBubble message={clerkMessage} isTyped={rules?.typeClerkText} />}
        </div>
        <div className="building-modal__title-group">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <h2>{buildingTitle}</h2>
            {rules?.helpfulUI && building.archetype === 'home' && livesHere && (() => {
              const robberyRate = (calcEffectiveRobberyChance(player, rules, turn, campaign) * 100).toFixed(1);
              const freshUnits = player.inventory?.freshFoodUnits || 0;
              const cannedUnits = player.inventory?.cannedFoodUnits || 0;
              const fastFoodCount = player.inventory?.fastFoodItems?.length || 0;
              const hasFridge = player.inventory?.appliances?.some(
                a => (a.id === 'refrigerator' || campaign?.items?.find(i => i.id === a.id)?.tags?.includes('refrigerator')) && !a.isBroken
              ) ?? false;
              const hasFreezer = player.inventory?.appliances?.some(
                a => (a.id === 'freezer' || campaign?.items?.find(i => i.id === a.id)?.tags?.includes('freezer')) && !a.isBroken
              ) ?? false;

              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginInlineEnd: '48px', marginTop: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    data-testid="home-burglary-badge"
                    onClick={onOpenBreakInModal}
                    style={{
                      fontSize: '12px',
                      fontWeight: 'bold',
                      background: 'rgba(0, 229, 255, 0.1)',
                      border: '1px solid var(--accent-cyan, #00e5ff)',
                      color: 'var(--accent-cyan, #00e5ff)',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer'
                    }}
                    title={t('buildingModal.clickForBreakInCalc', { defaultValue: 'Click to view burglary calculation' })}
                  >
                    🔓 {robberyRate}%
                  </button>

                  <button
                    type="button"
                    data-testid="pantry-pill-badge"
                    onClick={onOpenPantryModal}
                    title={t('homeRelax.pantryPillTooltip', { defaultValue: 'Pantry & Food Supplies' })}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      background: (freshUnits > 0 || cannedUnits > 0) ? 'rgba(46, 204, 113, 0.15)' : 'rgba(231, 76, 60, 0.15)',
                      border: `1px solid ${(freshUnits > 0 || cannedUnits > 0) ? 'rgba(46, 204, 113, 0.5)' : 'rgba(231, 76, 60, 0.5)'}`,
                      color: (freshUnits > 0 || cannedUnits > 0) ? '#2ecc71' : '#ff7675',
                      borderRadius: '12px',
                      padding: '2px 8px',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      cursor: 'pointer'
                    }}
                  >
                    <span>🥗 {freshUnits}</span>
                    {(cannedUnits > 0 || rules?.enableCookingSystem) && (
                      <span style={{ color: '#fbbf24' }}>🥫 {cannedUnits}</span>
                    )}
                    {fastFoodCount > 0 && (
                      <span style={{ fontSize: '11px', color: '#f1c40f' }}>
                        🍔 {fastFoodCount}
                      </span>
                    )}
                    {(hasFreezer || hasFridge) && (
                      <span style={{ fontSize: '11px', color: '#38bdf8' }}>
                        {hasFreezer ? '❄️' : '🧊'}
                      </span>
                    )}
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      </div>
    </>
  );
}
