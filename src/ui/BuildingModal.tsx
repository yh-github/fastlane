import { useState, useEffect, useRef, useCallback } from 'react';
import type { ControllerAction } from '../engine/gameController';
import type { CampaignBundle } from '../engine/dataLoader';
import type { PlayerState, PawnedItem, EconomySimulationState } from '../engine/gameState';
import type { ViewRules } from '../hooks/useDisplaySettings';
import { useTranslation } from 'react-i18next';
import {
  JobBoard,
  StoreFront,
  UniversityRegistry,
  WorkStation,
  HomeRelax,
  RentOffice,
  BankInterface,
  PawnShop,
  ActionReasonModal
} from './BuildingInteractions';
import { AppraisalDilemmaModal } from './buildings/work/AppraisalDilemmaModal';
import { ParkHazardModal } from './buildings/park/ParkHazardModal';
import { ParkAssessmentModal } from './buildings/park/ParkAssessmentModal';
import { StreetRobberyModal } from './StreetRobberyModal';
import { PantryDetailsModal } from './buildings/home/PantryDetailsModal';
import { HospitalServices } from './buildings/HospitalServices';
import { getAvailableItemsForBuilding } from '../engine/shopStock';
import { getClerkFace, computeClerkResponse } from './buildingModal';
import { AUTHENTIC_REPLICA_BUILDING_IDS, AuthenticBuildingRouter } from './buildingModal/AuthenticBuildingRouter';
import { ArcadeCorner } from './buildingModal/ArcadeCorner';
import { ParkPanel } from './buildingModal/ParkPanel';
import { BurglaryDetailsModal } from './buildingModal/BurglaryDetailsModal';
import { BuildingWindowBar, BuildingModalHeader } from './buildingModal/BuildingModalHeader';
import { useDraggableModal } from './hooks/useDraggableModal';
import { formatHours } from '../engine/statMath';
import { calcShiftPay, getBusyWeekModifiers } from '../engine/jobEngine';
import { isRentOfficeOpen as isRentOfficeOpenRule, playerLivesAt } from '../engine/buildingRules';

interface BuildingModalProps {
  player: PlayerState | null;
  campaign: CampaignBundle | null;
  currentBuildingId: string | null;
  turn: number;
  economicIndex: number;
  rules: ViewRules;
  pawnShopItemsForSale?: PawnedItem[];
  economySimulation?: EconomySimulationState;
  gameSeed?: number;
  busyLocations?: Record<string, boolean>;
  onAction: (action: ControllerAction) => Promise<any>;
  onOpenInventory?: (section?: string) => void;
  onClose: () => void;
  isReentry?: boolean;
}

export function BuildingModal({
  player,
  campaign,
  currentBuildingId,
  turn,
  economicIndex,
  rules,
  pawnShopItemsForSale,
  economySimulation,
  gameSeed,
  busyLocations,
  onAction,
  onOpenInventory,
  onClose,
  isReentry = false
}: BuildingModalProps) {
  const { t } = useTranslation();
  const [clerkMessage, setClerkMessage] = useState<string>('');
  const [terminationNotice, setTerminationNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'shop' | 'pawn'>('shop');
  const [educationTab, setEducationTab] = useState<'available' | 'tree'>('available');
  const [bankTab, setBankTab] = useState<'banking' | 'stocks' | 'loans'>('banking');
  const [isWorkDeckOpen, setIsWorkDeckOpen] = useState(false);
  const [helpParkMode, setHelpParkMode] = useState<'relax' | 'workout' | null>(null);

  const hasPendingMiniGame = !!(player?.pendingMiniGame || player?.pendingAppraisalDilemma);

  const safeClose = useCallback(() => {
    if (hasPendingMiniGame) return;
    onClose();
  }, [hasPendingMiniGame, onClose]);

  const [selectedWorkMode, setSelectedWorkMode] = useState<import('../engine/jobEngine').WorkMode>(() => {
    try {
      const saved = sessionStorage.getItem('fastlane_selected_work_mode');
      if (saved && ['work_work', 'look_busy', 'face_time', 'show_initiative', 'innovate'].includes(saved)) {
        return saved as import('../engine/jobEngine').WorkMode;
      }
    } catch {
      // ignore
    }
    return 'work_work';
  });
  const [isBreakInModalOpen, setIsBreakInModalOpen] = useState(false);
  const [isPantryModalOpen, setIsPantryModalOpen] = useState(false);
  const justUpdatedMessageRef = useRef(false);

  // Overflow and compact layout detection
  const contentRef = useRef<HTMLDivElement>(null);
  const [isContentOverflowing, setIsContentOverflowing] = useState(false);

  const {
    modalRef,
    position,
    customSize,
    isDragging,
    modalMargin,
    measuredRect,
    copiedNotification,
    handleMarginChange,
    handleHeaderPointerDown,
    handleResizePointerDown,
    handleResetLayout,
    handleCopyLayoutSpec
  } = useDraggableModal();

  // Esc key closes internal sub-popups first
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (hasPendingMiniGame) {
          e.stopImmediatePropagation();
          return;
        }
        if (helpParkMode) {
          e.stopImmediatePropagation();
          setHelpParkMode(null);
          return;
        }
        if (isBreakInModalOpen) {
          e.stopImmediatePropagation();
          setIsBreakInModalOpen(false);
          return;
        }
        if (isPantryModalOpen) {
          e.stopImmediatePropagation();
          setIsPantryModalOpen(false);
          return;
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [hasPendingMiniGame, isBreakInModalOpen, isPantryModalOpen, helpParkMode]);

  // Helper to pick random string if translation is an array
  const getRandomMessage = useCallback((key: string, defaultValue: string) => {
    const messages = t(key, { returnObjects: true, defaultValue });
    if (Array.isArray(messages)) {
      return messages[Math.floor(Math.random() * messages.length)];
    }
    return messages as unknown as string;
  }, [t]);

  const building = campaign?.buildings.find(b => b.id === currentBuildingId) || null;

  // Initialize greeting on entering building
  useEffect(() => {
    if (!building) return;
    if (isReentry) {
      setClerkMessage('');
      return;
    }
    const isRentOfficeOpen = player ? isRentOfficeOpenRule(player, turn, campaign, rules) : false;
    const shouldShow = building.archetype !== 'home' && building.archetype !== 'park' && (building.id !== 'apartment_complex' || isRentOfficeOpen);

    if (shouldShow) {
      let greetingKey = `clerkDialogs.${building.id}.greeting`;
      if (building.id === 'hospital' && player) {
        if (player.physicalCondition !== undefined && player.physicalCondition < 25) {
          greetingKey = 'clerkDialogs.hospital.greetingCritical';
        } else if (player.money <= 0) {
          greetingKey = 'clerkDialogs.hospital.greetingBroke';
        } else if (player.mentalCondition !== undefined && player.mentalCondition < 25) {
          greetingKey = 'clerkDialogs.hospital.greetingBurntOut';
        } else if (player.currentJobId?.startsWith('hospital_')) {
          greetingKey = 'clerkDialogs.hospital.greetingStaff';
        }
      }
      if (building.id === 'discount_and_pawn' || building.archetype === 'discount_and_pawn') {
        greetingKey = 'clerkDialogs.z_mart.greeting';
      }
      setClerkMessage(getRandomMessage(greetingKey, t('clerkDialogs.default.greeting')));
    } else {
      setClerkMessage('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentBuildingId, isReentry]);

  // Handle global click to close speech bubble
  useEffect(() => {
    if (!clerkMessage) return;

    const handleGlobalClick = () => {
      if (justUpdatedMessageRef.current) {
        justUpdatedMessageRef.current = false;
        return;
      }
      setClerkMessage('');
    };

    const timeoutId = setTimeout(() => {
      window.addEventListener('click', handleGlobalClick);
    }, 50);

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('click', handleGlobalClick);
    };
  }, [clerkMessage]);

  // Reset tab on building change
  useEffect(() => {
    setActiveTab('shop');
    setEducationTab('available');
    setBankTab('banking');
    setIsWorkDeckOpen(false);
    setIsContentOverflowing(false);
  }, [currentBuildingId]);

  useEffect(() => {
    setIsContentOverflowing(false);
  }, [currentBuildingId, educationTab, bankTab, activeTab]);

  useEffect(() => {
    const checkOverflow = () => {
      if (!contentRef.current) return;
      const el = contentRef.current;
      const isTinyScreen = typeof window !== 'undefined' && (window.innerHeight <= 540 || window.innerWidth <= 560);
      if (isTinyScreen) {
        setIsContentOverflowing(true);
        return;
      }
      if (!isContentOverflowing) {
        if (el.scrollHeight > el.clientHeight + 2) {
          setIsContentOverflowing(true);
        }
      } else {
        if (el.scrollHeight + 35 <= el.clientHeight) {
          setIsContentOverflowing(false);
        }
      }
    };

    checkOverflow();
    const timer = setTimeout(checkOverflow, 40);
    return () => clearTimeout(timer);
  }, [currentBuildingId, educationTab, bankTab, activeTab, isContentOverflowing, measuredRect, isWorkDeckOpen]);

  if (!player || !campaign || !currentBuildingId || !building) return null;

  const isAuthenticReplica = rules?.guiStyle === 'authentic' && (AUTHENTIC_REPLICA_BUILDING_IDS.has(building.id) || building.archetype === 'home');

  const playerJobHere = player.currentJobId
    ? campaign.jobs.find(j => j.id === player.currentJobId && j.locationId === currentBuildingId)
    : null;

  const isAdvancedWorkGUI = Boolean(rules?.advancedWorkGUI);
  const workConsoleStyle = rules?.workConsoleStyle || 'popup';
  const itemsHere = getAvailableItemsForBuilding(building, campaign, turn, player.id, gameSeed);

  const handleActionIntercept = async (payload: any) => {
    if (
      hasPendingMiniGame &&
      payload.type !== 'resolve_appraisal_dilemma' &&
      payload.type !== 'resolve_mini_game' &&
      payload.type !== 'redraw_initiative'
    ) {
      return;
    }
    const actionLog = await onAction(payload);
    const nextMsg = computeClerkResponse(payload, actionLog, building, t, getRandomMessage);
    if (nextMsg) {
      setClerkMessage(nextMsg);
      justUpdatedMessageRef.current = true;
    }
    const isFiringLog = (log: any) => {
      const checkKey = (k?: string) => k === 'action.job.fired' || k === 'action.job.firedDepLow' || k === 'action.job.firedMistakes';
      if (Array.isArray(log)) return log.some(l => checkKey(l?.key));
      return checkKey(log?.key);
    };
    if (payload.type === 'work' && isFiringLog(actionLog)) {
      if (isAdvancedWorkGUI) {
        setTerminationNotice(nextMsg || t('action.job.fired', { defaultValue: "You're fired!" }));
      }
    }
    return actionLog;
  };

  const housing = campaign.housing.find(h => h.id === player.currentHousingId);
  const livesHere = playerLivesAt(player, building.id, campaign);
  const isPenthouse = player.currentHousingId === 'penthouse';
  const buildingTitle = (building.archetype === 'home' && livesHere)
    ? (housing
        ? t(`housing.${housing.id}`, { defaultValue: housing.name })
        : (isPenthouse ? t('housing.penthouse', { defaultValue: 'Penthouse Suite' }) : t(`building.${building.id}`, { defaultValue: building.name })))
    : t(`building.${building.id}`, { defaultValue: building.name });

  const isRentOfficeOpen = isRentOfficeOpenRule(player, turn, campaign, rules);
  const isDiscountAndPawn = building.archetype === 'discount_and_pawn';
  const shouldShowSpeechBubble = building.archetype !== 'home' && building.archetype !== 'park' && (building.id !== 'apartment_complex' || isRentOfficeOpen || !!clerkMessage);

  let currentFace = getClerkFace(building.id, building.archetype);
  if (building.archetype === 'home' && !livesHere) {
    currentFace = '🚫';
  } else if (building.archetype === 'home' && livesHere && isPenthouse) {
    currentFace = '🏙️';
  } else if (building.id === 'apartment_complex' && !isRentOfficeOpen && !clerkMessage) {
    currentFace = '🚫';
  } else if (building.archetype === 'park') {
    currentFace = '🌳';
  }

  const renderBuildingServices = () => (
    <>
      {isDiscountAndPawn && (
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            data-testid="tab-shop"
            onClick={() => setActiveTab('shop')}
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: '6px',
              fontWeight: 'bold',
              background: activeTab === 'shop' ? 'var(--accent-cyan, #00e5ff)' : 'rgba(255,255,255,0.05)',
              color: activeTab === 'shop' ? '#000' : '#fff',
              border: activeTab === 'shop' ? '1px solid var(--accent-cyan, #00e5ff)' : '1px solid #444',
              cursor: 'pointer'
            }}
          >
            🛒 {t('buildingModal.tabShop', { defaultValue: 'Shop' })}
          </button>
          <button
            data-testid="tab-pawn"
            onClick={() => setActiveTab('pawn')}
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: '6px',
              fontWeight: 'bold',
              background: activeTab === 'pawn' ? 'var(--accent-cyan, #00e5ff)' : 'rgba(255,255,255,0.05)',
              color: activeTab === 'pawn' ? '#000' : '#fff',
              border: activeTab === 'pawn' ? '1px solid var(--accent-cyan, #00e5ff)' : '1px solid #444',
              cursor: 'pointer'
            }}
          >
            ⚖️ {t('buildingModal.tabPawn', { defaultValue: 'Pawn' })}
          </button>
        </div>
      )}

      {isDiscountAndPawn && activeTab === 'shop' && (
        <StoreFront
          player={player}
          onAction={handleActionIntercept}
          availableItems={itemsHere}
          economicIndex={economicIndex}
          rules={rules}
          campaign={campaign}
        />
      )}
      {isDiscountAndPawn && activeTab === 'pawn' && (
        <PawnShop
          player={player}
          onAction={handleActionIntercept}
          economicIndex={economicIndex}
          pawnShopItemsForSale={pawnShopItemsForSale}
          rules={rules}
          campaign={campaign}
          compact={isContentOverflowing}
        />
      )}

      {!isDiscountAndPawn && (
        <>
          {building.archetype === 'employment' && (
            <JobBoard
              player={player}
              onAction={handleActionIntercept}
              availableJobs={campaign.jobs}
              buildings={campaign.buildings}
              economicIndex={economicIndex}
              campaign={campaign}
              rules={rules}
            />
          )}
          {building.id === 'red_pirate' && rules?.enableBusyWeeks && busyLocations?.['red_pirate'] && Boolean(playerJobHere) && (
            <div
              data-testid="busy-week-banner"
              style={{
                marginBottom: isContentOverflowing ? '4px' : '6px',
                padding: isContentOverflowing ? '4px 8px' : '5px 10px',
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                borderRadius: '6px',
                color: '#ef4444',
                fontWeight: 'bold',
                fontSize: isContentOverflowing ? '11px' : '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                lineHeight: '1.2'
              }}
            >
              <span style={{ fontSize: '14px' }}>🏴‍☠️</span>
              <span>{t('buildingModal.rushNotice', { defaultValue: 'ALL HANDS ON DECK! Mandatory rush shift required (+bonus Dep & wage).' })}</span>
            </div>
          )}
          {building.id === 'red_pirate' && rules?.enableArcade && (
            <ArcadeCorner
              player={player}
              rules={rules}
              compact={isContentOverflowing}
              onAction={handleActionIntercept}
            />
          )}
          {itemsHere.length > 0 && building.archetype !== 'pawnshop' && (
            <StoreFront
              player={player}
              onAction={handleActionIntercept}
              availableItems={itemsHere}
              economicIndex={economicIndex}
              rules={rules}
              campaign={campaign}
            />
          )}
          {building.archetype === 'education' && (
            <UniversityRegistry
              player={player}
              onAction={handleActionIntercept}
              availableDegrees={campaign.education}
              rules={rules}
              campaign={campaign}
              economicIndex={economicIndex}
              activeTab={educationTab}
              onTabChange={setEducationTab}
              compact={isContentOverflowing}
              onClerkSpeak={(msg) => {
                setClerkMessage(msg);
                justUpdatedMessageRef.current = true;
              }}
            />
          )}
          {building.archetype === 'housing' && (
            <RentOffice
              player={player}
              campaign={campaign}
              turn={turn}
              economicIndex={economicIndex}
              rules={rules}
              onAction={handleActionIntercept}
            />
          )}
          {(building.id === 'hospital' || building.archetype === 'hospital') && (
            <HospitalServices
              player={player}
              onAction={handleActionIntercept}
              economicIndex={economicIndex}
              rules={rules}
              campaign={campaign}
            />
          )}
          {building.archetype === 'bank' && (
            <BankInterface
              player={player}
              campaign={campaign}
              turn={turn}
              economicIndex={economicIndex}
              rules={rules}
              economySimulation={economySimulation}
              onAction={handleActionIntercept}
              activeTab={bankTab}
              onTabChange={setBankTab}
              compact={isContentOverflowing}
            />
          )}
          {building.archetype === 'pawnshop' && (
            <PawnShop
              player={player}
              onAction={handleActionIntercept}
              economicIndex={economicIndex}
              pawnShopItemsForSale={pawnShopItemsForSale}
              rules={rules}
              campaign={campaign}
              compact={isContentOverflowing}
            />
          )}
          {building.archetype === 'home' && (
            livesHere ? (
              <HomeRelax
                player={player}
                campaign={campaign}
                rules={rules}
                economicIndex={economicIndex}
                onAction={handleActionIntercept}
                onOpenInventory={onOpenInventory}
              />
            ) : (
              <div className="interaction-panel">
                <h3>{t(`building.${building.id}`, { defaultValue: building.name })}</h3>
                <p style={{ fontSize: '12px' }}>{t('buildingModal.dontLiveHere', "You don't live here.")}</p>
              </div>
            )
          )}
          {building.archetype === 'park' && (
            <ParkPanel
              building={building}
              player={player}
              campaign={campaign}
              rules={rules}
              onAction={handleActionIntercept}
              onOpenHelp={setHelpParkMode}
            />
          )}
        </>
      )}
    </>
  );

  const isCurved = rules?.guiStyle === 'authentic' || rules?.authenticCurvedPaths !== false;

  return (
    <div
      ref={modalRef}
      className={`building-modal ${isCurved ? 'building-modal--curved' : 'building-modal--schematic'}${rules?.guiStyle === 'authentic' ? ' building-modal--authentic' : ''}${isAuthenticReplica ? ' building-modal--authentic-replica' : ''}${isContentOverflowing ? ' building-modal--compact' : ''}`}
      style={{
        '--modal-margin': `${modalMargin}px`,
        ...(position ? { left: `${position.x}px`, top: `${position.y}px` } : {}),
        ...(customSize ? { width: `${customSize.width}px`, height: `${customSize.height}px`, maxWidth: 'none', maxHeight: 'none' } : {})
      } as React.CSSProperties}
    >
      {rules?.showWindowPositionSize && (
        <BuildingWindowBar
          modalMargin={modalMargin}
          measuredRect={measuredRect}
          copiedNotification={copiedNotification}
          hasCustomLayout={Boolean(position || customSize || modalMargin !== 3)}
          onMarginChange={handleMarginChange}
          onCopyLayoutSpec={handleCopyLayoutSpec}
          onResetLayout={handleResetLayout}
        />
      )}

      {isAuthenticReplica ? (
        <AuthenticBuildingRouter
          building={building}
          player={player}
          campaign={campaign}
          turn={turn}
          economicIndex={economicIndex}
          rules={rules}
          pawnShopItemsForSale={pawnShopItemsForSale}
          economySimulation={economySimulation}
          gameSeed={gameSeed}
          livesHere={livesHere}
          bankTab={bankTab}
          onBankTabChange={setBankTab}
          onAction={handleActionIntercept}
          onClose={safeClose}
        />
      ) : (
        <>
          <BuildingModalHeader
            building={building}
            buildingTitle={buildingTitle}
            currentFace={currentFace}
            clerkMessage={clerkMessage}
            shouldShowSpeechBubble={shouldShowSpeechBubble}
            player={player}
            campaign={campaign}
            rules={rules}
            turn={turn}
            livesHere={livesHere}
            isDragging={isDragging}
            educationTab={educationTab}
            bankTab={bankTab}
            hasPendingMiniGame={hasPendingMiniGame}
            onEducationTabChange={setEducationTab}
            onBankTabChange={setBankTab}
            onOpenBroker={() => handleActionIntercept({ type: 'open_broker' })}
            onHeaderPointerDown={handleHeaderPointerDown}
            onClose={safeClose}
            onOpenBreakInModal={() => setIsBreakInModalOpen(true)}
            onOpenPantryModal={() => setIsPantryModalOpen(true)}
          />

          <div
            ref={contentRef}
            className="building-modal__content"
            style={{
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              paddingBottom: ((playerJobHere && !isAdvancedWorkGUI) || building.archetype === 'education') ? '20px' : '0'
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: building.archetype === 'home' ? '0px' : '10px', flex: '1 0 auto' }}>
              {renderBuildingServices()}
            </div>

            {playerJobHere && isAdvancedWorkGUI && !isWorkDeckOpen && (
              <div
                className="building-modal__work-dock"
                data-testid="tab-work"
                style={{
                  marginTop: 'auto',
                  paddingTop: isContentOverflowing ? '4px' : '8px',
                  borderTop: '1px solid rgba(255, 255, 255, 0.12)',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  flexShrink: 0
                }}
              >
                <button
                  data-testid="btn-toggle-work"
                  data-action-target={`work-${playerJobHere.id}`}
                  onClick={() => !hasPendingMiniGame && setIsWorkDeckOpen(true)}
                  disabled={hasPendingMiniGame}
                  style={{
                    width: '100%',
                    maxWidth: isContentOverflowing ? '220px' : '260px',
                    padding: isContentOverflowing ? '4px 10px' : '5px 12px',
                    background: hasPendingMiniGame
                      ? '#333'
                      : 'linear-gradient(145deg, #059669 0%, #047857 100%)',
                    color: hasPendingMiniGame ? '#777' : '#fff',
                    border: hasPendingMiniGame ? '1px solid #555' : '1px solid #34d399',
                    borderRadius: '6px',
                    fontWeight: 'bold',
                    fontSize: isContentOverflowing ? '0.78rem' : '0.82rem',
                    cursor: hasPendingMiniGame ? 'not-allowed' : 'pointer',
                    opacity: hasPendingMiniGame ? 0.6 : 1,
                    boxShadow: hasPendingMiniGame
                      ? 'none'
                      : '0 0 10px rgba(52, 211, 153, 0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span data-testid="btn-work-dock" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.95rem' }}>💼</span>
                    <span>{t('workStation.workBtnShort', { defaultValue: 'WORK' })}</span>
                    {building.id === 'red_pirate' && rules?.enableBusyWeeks && busyLocations?.['red_pirate'] && (
                      <span style={{ fontSize: '0.68rem', background: '#ef4444', color: '#fff', borderRadius: '4px', padding: '1px 4px', fontWeight: 'bold' }}>🏴‍☠️ {t('buildingModal.rush', { defaultValue: 'RUSH' })}</span>
                    )}
                  </span>
                </button>
              </div>
            )}
          </div>

          {playerJobHere && isAdvancedWorkGUI && isWorkDeckOpen && !hasPendingMiniGame && (
            <WorkStation
              player={player}
              onAction={handleActionIntercept}
              job={playerJobHere}
              campaign={campaign}
              rules={rules}
              busyLocations={busyLocations}
              layoutMode={workConsoleStyle}
              modalRef={modalRef}
              selectedMode={selectedWorkMode}
              onSelectMode={setSelectedWorkMode}
              onClose={() => setIsWorkDeckOpen(false)}
            />
          )}

          {playerJobHere && !isAdvancedWorkGUI && (() => {
            const shiftCost = campaign?.config?.timeRules?.workSessionCost ?? 6;
            const allowPartial = rules?.allowPartialHours ?? true;
            const isWorkDisabled = hasPendingMiniGame || (allowPartial ? player.hoursRemaining <= 0 : player.hoursRemaining < shiftCost);
            const actualHoursWorked = allowPartial && player.hoursRemaining < shiftCost ? player.hoursRemaining : shiftCost;
            const isBusyHere = Boolean(playerJobHere.locationId && busyLocations?.[playerJobHere.locationId]);
            const wageEarned = calcShiftPay(
              player.currentWage || playerJobHere.baseWage,
              actualHoursWorked,
              shiftCost,
              getBusyWeekModifiers(rules, isBusyHere).wageMultiplier
            );

            return (
              <div
                className="building-work-bottom-dock"
                data-testid="dock-work-basic"
                style={{
                  position: 'absolute',
                  bottom: '0px',
                  left: '50%',
                  transform: 'translate(-50%, 50%)',
                  zIndex: 60,
                  display: 'flex',
                  justifyContent: 'center',
                  pointerEvents: 'auto'
                }}
              >
                <button
                  id={`work-${playerJobHere.id}`}
                  data-action-target={`work-${playerJobHere.id}`}
                  data-testid="btn-work"
                  onClick={() => handleActionIntercept({ type: 'work', jobId: playerJobHere.id })}
                  disabled={isWorkDisabled}
                  title={rules?.helpfulUI
                    ? t('buildingModal.workTooltip', {
                      hours: formatHours(shiftCost), wage: wageEarned, defaultValue: `Work (${formatHours(shiftCost)}h, +$${wageEarned})`
                    })
                    : undefined}
                  style={{
                    background: isWorkDisabled ? '#333' : 'linear-gradient(180deg, #0284c7 0%, #0369a1 100%)',
                    color: isWorkDisabled ? '#777' : '#fff',
                    border: isWorkDisabled ? '2px solid #555' : '2px solid #38bdf8',
                    boxShadow: isWorkDisabled ? 'none' : '0 4px 10px rgba(0,0,0,0.8), 0 0 10px rgba(56,189,248,0.5)',
                    padding: '4px 18px',
                    borderRadius: '4px',
                    fontWeight: 'bold',
                    fontSize: '0.92rem',
                    letterSpacing: '1px',
                    cursor: isWorkDisabled ? 'not-allowed' : 'pointer',
                    textTransform: 'uppercase',
                    minWidth: 'auto',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {t('workStation.workBtnText', { defaultValue: 'WORK' })}
                </button>
              </div>
            );
          })()}
        </>
      )}

      {hasPendingMiniGame && (() => {
        const dilemma = (player.pendingMiniGame || player.pendingAppraisalDilemma)!;
        if (dilemma.gameType === 'park_hazard') {
          const hazardCard = dilemma.options[0];
          if (hazardCard?.cardId === 'hazard_pickpocket' && (hazardCard.cashAmount ?? 0) < 0) {
            return (
              <StreetRobberyModal
                lostAmount={Math.abs(hazardCard.cashAmount || 0)}
                location={building ? (building.name || building.id) : 'park'}
                modifications={hazardCard.mentalAmount ? [{ stat: 'mental', diff: hazardCard.mentalAmount }] : []}
                isHelpfulUI={rules?.helpfulUI ?? true}
                rules={rules}
                onClose={() => handleActionIntercept({ type: 'resolve_mini_game', choiceIndex: 0 })}
              />
            );
          }
          return (
            <ParkHazardModal
              hazard={hazardCard}
              onClose={() => handleActionIntercept({ type: 'resolve_mini_game', choiceIndex: 0 })}
            />
          );
        }

        return (
          <AppraisalDilemmaModal
            dilemma={dilemma}
            player={player}
            campaign={campaign}
            compact={isContentOverflowing}
            onSelectOption={(idx) => handleActionIntercept({ type: 'resolve_mini_game', choiceIndex: idx })}
            onRedraw={() => handleActionIntercept({ type: 'redraw_initiative' })}
          />
        );
      })()}

      {helpParkMode && (
        <ParkAssessmentModal
          mode={helpParkMode}
          player={player}
          campaign={campaign}
          rules={rules}
          onClose={() => setHelpParkMode(null)}
        />
      )}

      {isBreakInModalOpen && (
        <BurglaryDetailsModal
          player={player}
          campaign={campaign}
          rules={rules}
          turn={turn}
          onClose={() => setIsBreakInModalOpen(false)}
        />
      )}

      {isPantryModalOpen && player && (
        <PantryDetailsModal
          player={player}
          campaign={campaign || undefined}
          rules={rules}
          onAction={handleActionIntercept}
          onClose={() => setIsPantryModalOpen(false)}
        />
      )}

      {rules?.allowWindowMoveResize && !isAuthenticReplica && (
        <div
          className="building-modal__resize-handle"
          data-testid="building-modal-resize-handle"
          onPointerDown={handleResizePointerDown}
          title={t('buildingModal.resizeTooltip', { defaultValue: 'Drag corner to resize window' })}
        />
      )}

      {terminationNotice && (
        <ActionReasonModal
          title={t('workStation.firedTitle', { defaultValue: 'EMPLOYMENT TERMINATED' })}
          reason={terminationNotice}
          onClose={() => {
            setTerminationNotice(null);
            setIsWorkDeckOpen(false);
          }}
        />
      )}
    </div>
  );
}
