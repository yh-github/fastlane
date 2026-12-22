import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ErrorBoundary } from './ErrorBoundary';
import type { GoalFilter } from '../utils/logCategorizer';
import { Dashboard, type HudFoldState } from './Dashboard';
import { useNavigationGuard } from '../hooks/useNavigationGuard';
import { BuildingModal } from './BuildingModal';
import { GameMap } from './GameMap';
import { GameLog } from './GameLog';
import { WeekendScreen } from './WeekendScreen';
import { InventoryModal } from './InventoryModal';
import { AuthenticGoalsModal } from './authentic/AuthenticGoalsModal';
import { AuthenticDiplomaModal } from './authentic/AuthenticDiplomaModal';
import { AuthenticLotteryModal } from './authentic/AuthenticLotteryModal';
import { AuthenticCashCalculator } from './authentic/AuthenticCashCalculator';
import { AppraisalDilemmaModal } from './buildings/work/AppraisalDilemmaModal';
import { ParkHazardModal } from './buildings/park/ParkHazardModal';
import { NewspaperModal } from './NewspaperModal';
import { SettingsModal } from './SettingsModal';
import { HudAttributeInfoModal } from './HudAttributeInfoModal';
import { AnimationLayer } from './AnimationLayer';
import { useGameAnimations } from '../hooks/useGameAnimations';
import { useGameEngine } from '../hooks/useGameEngine';
import { TurnEventsQueue } from './TurnEventsQueue';
import { StreetRobberyModal } from './StreetRobberyModal';
import { useTranslation } from 'react-i18next';
import { formatQuarterHours } from '../engine/statMath';
import { CenterWalkAnimation } from './CenterWalkAnimation';
import { useIsLandscape } from '../hooks/useScreenOrientation';
import type { GameState } from '../engine/gameState';
import type { CampaignBundle } from '../engine/dataLoader';
import type { ReplayData } from '../engine/replayTypes';
import type { LogEntry } from '../hooks/gameEngine';
import type { ActiveModal } from '../types/modal';
import { saveAutoSave, clearAutoSave, resolveCampaignId } from '../utils/saveManager';

export interface GameSessionProps {
  campaign: CampaignBundle;
  campaignId?: string;
  initialGameState: GameState;
  onGameOver: (info: { playerName: string; turn: number; replayData: ReplayData | null }) => void;
  onQuitToTitle: () => void;
  initialLogs?: LogEntry[];
  initialReplayData?: ReplayData | null;
  initialActivePlayerIndex?: number;
  initialActiveModal?: ActiveModal;
  isResumed?: boolean;
}

export const GameSession: React.FC<GameSessionProps> = ({
  campaign,
  campaignId,
  initialGameState,
  onGameOver,
  onQuitToTitle,
  initialLogs,
  initialReplayData,
  initialActivePlayerIndex,
  initialActiveModal,
  isResumed,
}) => {
  const { t } = useTranslation();
  const isLandscape = useIsLandscape();
  const [activeModal, setActiveModal] = useState<ActiveModal>(() => {
    if (isResumed) {
      if (initialActiveModal !== undefined) return initialActiveModal;
      const playerIdx = initialActivePlayerIndex ?? 0;
      const activeP = initialGameState.players[playerIdx];
      const bldId = activeP ? campaign.map.nodes.find((n) => n.id === activeP.position)?.buildingId : null;
      return bldId ? { type: 'building' } : null;
    }
    return null;
  });
  const previousModalRef = useRef<ActiveModal>(null);
  const [activeLogFilter, setActiveLogFilter] = useState<GoalFilter | null>(null);
  const [hudFoldState, setHudFoldState] = useState<HudFoldState>('full');
  const [selectedHudAttribute, setSelectedHudAttribute] = useState<string | null>(null);

  const openModal = useCallback((modal: ActiveModal) => {
    setActiveModal((current) => {
      if (current?.type === 'building' && (modal?.type === 'inventory' || modal?.type === 'settings' || modal?.type === 'log')) {
        previousModalRef.current = current;
      } else if (modal?.type !== 'inventory' && modal?.type !== 'settings' && modal?.type !== 'log') {
        previousModalRef.current = null;
      }
      return modal;
    });
  }, []);

  const closeModal = useCallback(() => {
    if (previousModalRef.current) {
      const prev = previousModalRef.current;
      previousModalRef.current = null;
      setActiveModal(prev);
    } else {
      setActiveModal(null);
    }
  }, []);

  const handleOpenInventory = useCallback((section?: string) => {
    openModal({ type: 'inventory', section: section || null });
  }, [openModal]);

  const handleOpenGoals = useCallback((playerIndex?: number) => {
    openModal({ type: 'goals', playerIndex: playerIndex });
  }, [openModal]);

  const handleOpenLog = useCallback(() => {
    openModal({ type: 'log' });
  }, [openModal]);

  const {
    floatingAnims,
    triggerAnim,
    triggerScreenShake,
    removeAnim,
    clearFloatingAnims,
    isAnimating,
    setIsAnimating,
  } = useGameAnimations();

  const {
    gameState,
    setGameState,
    logs,
    activePlayerIndex,
    handleAction,
    handleNodeClick,
    recordReplayAction,
    replayData,
    streetRobberyNotice,
    setStreetRobberyNotice,
    isTravelling,
  } = useGameEngine(
    campaign,
    initialGameState,
    triggerAnim,
    setIsAnimating,
    isAnimating,
    openModal,
    closeModal,
    triggerScreenShake,
    clearFloatingAnims,
    initialLogs,
    initialReplayData,
    initialActivePlayerIndex,
    isResumed
  );

  useNavigationGuard({ enabled: gameState?.phase === 'playing' });

  // Keep latest snapshot in a ref so visibilitychange/pagehide listeners never churn
  const autoSaveSnapshotRef = useRef({ gameState, logs, replayData, activePlayerIndex, activeModal, campaignId, campaign });
  autoSaveSnapshotRef.current = { gameState, logs, replayData, activePlayerIndex, activeModal, campaignId, campaign };

  // Auto-save game state changes
  useEffect(() => {
    if (!gameState) return;
    if (gameState.phase === 'game-over' || gameState.winnerId) {
      clearAutoSave();
      return;
    }
    if (gameState.phase === 'playing' || gameState.phase === 'weekend') {
      const resolvedId = resolveCampaignId(campaignId || gameState.campaignId || campaign.id);
      saveAutoSave({
        version: 1,
        campaignId: resolvedId,
        gameState,
        logs,
        replayData,
        activePlayerIndex,
        activeModal: activeModal?.type === 'settings' ? null : activeModal,
        timestamp: Date.now(),
      });
    }
  }, [gameState, activeModal, logs, activePlayerIndex, campaignId, replayData, campaign]);

  // Page hide / visibilitychange listener to ensure immediate save when backgrounding on mobile
  useEffect(() => {
    const handleVisibilityOrUnload = () => {
      if (document.visibilityState === 'hidden') {
        const snap = autoSaveSnapshotRef.current;
        if (!snap.gameState || snap.gameState.phase === 'game-over' || snap.gameState.winnerId) return;
        if (snap.gameState.phase === 'playing' || snap.gameState.phase === 'weekend') {
          const resolvedId = resolveCampaignId(snap.campaignId || snap.gameState.campaignId || snap.campaign.id);
          saveAutoSave({
            version: 1,
            campaignId: resolvedId,
            gameState: snap.gameState,
            logs: snap.logs,
            replayData: snap.replayData,
            activePlayerIndex: snap.activePlayerIndex,
            activeModal: snap.activeModal?.type === 'settings' ? null : snap.activeModal,
            timestamp: Date.now(),
          });
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrUnload);
    window.addEventListener('pagehide', handleVisibilityOrUnload);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrUnload);
      window.removeEventListener('pagehide', handleVisibilityOrUnload);
    };
  }, []);

  // Handle Game Over transition
  useEffect(() => {
    if (gameState?.phase === 'game-over') {
      clearAutoSave();
      onGameOver({
        playerName: gameState.players.find(p => p.id === gameState.winnerId)?.name ?? '',
        turn: gameState.turn,
        replayData,
      });
    }
  }, [gameState?.phase, gameState?.winnerId, gameState?.turn, replayData, onGameOver]);

  // Global Esc key closes top active window/modal scoped to this session
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedHudAttribute) {
          setSelectedHudAttribute(null);
          return;
        }
        if (streetRobberyNotice) {
          if (streetRobberyNotice.onConfirm) {
            streetRobberyNotice.onConfirm();
          } else {
            setStreetRobberyNotice(null);
          }
          return;
        }
        if (
          activeModal?.type === 'settings' ||
          activeModal?.type === 'inventory' ||
          activeModal?.type === 'goals' ||
          activeModal?.type === 'log' ||
          activeModal?.type === 'newspaper'
        ) {
          closeModal();
          return;
        }
        const activeP = gameState?.players?.[activePlayerIndex] || null;
        const currentBldId = (activeP && campaign)
          ? (campaign.map.nodes.find((n) => n.id === activeP.position)?.buildingId || null)
          : null;
        const isWknd = Boolean(activeP && !activeP.turnFlags?.hasSeenWeekend && (gameState?.turn ?? 0) > 1);

        if (activeModal?.type === 'building' && currentBldId && !isWknd) {
          const hasDilemma = Boolean(activeP && (activeP.pendingMiniGame || activeP.pendingAppraisalDilemma));
          if (hasDilemma) {
            return;
          }
          closeModal();
          if (activeP && activeP.hoursRemaining <= 0) {
            handleAction({ type: 'end-turn' });
          } else if (activeP && gameState?.rules?.reenterCurrentLocationCost) {
            handleAction({ type: 'exit_building' });
          }
          return;
        }
      }
      if (e.key === 'F4') {
        e.preventDefault();
        if (activeModal?.type === 'inventory') {
          closeModal();
        } else {
          handleOpenInventory();
        }
        return;
      }
      if (e.key === 'F6') {
        e.preventDefault();
        if (activeModal?.type === 'goals') {
          closeModal();
        } else {
          handleOpenGoals();
        }
        return;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedHudAttribute,
    streetRobberyNotice,
    setStreetRobberyNotice,
    activeModal,
    closeModal,
    campaign,
    gameState,
    activePlayerIndex,
    handleAction,
    handleOpenInventory,
    handleOpenGoals,
  ]);

  const activePlayer = gameState?.players?.[activePlayerIndex] || null;

  const handleOpenDiploma = useCallback((degreeId?: string, degreeName?: string) => {
    openModal({
      type: 'diploma',
      degreeId,
      degreeName: degreeName || 'University Degree',
      playerName: activePlayer?.name || 'Player',
    });
  }, [openModal, activePlayer?.name]);

  const handleOpenLottery = useCallback((prizeAmount: number = 0) => {
    openModal({
      type: 'lottery',
      prizeAmount,
    });
  }, [openModal]);
  const currentBuildingId = (activePlayer && campaign)
    ? (campaign.map.nodes.find((n) => n.id === activePlayer.position)?.buildingId || null)
    : null;

  const lastGreetedNodeRef = useRef<{ turn: number; playerIndex: number; position: string } | null>(null);
  const previousPlayerPositionRef = useRef<string | null>(null);

  // If the active player moves to a different position, reset the greeted location
  useEffect(() => {
    if (activePlayer && previousPlayerPositionRef.current !== null && previousPlayerPositionRef.current !== activePlayer.position) {
      lastGreetedNodeRef.current = null;
    }
    previousPlayerPositionRef.current = activePlayer?.position ?? null;
  }, [activePlayer?.position]);

  const isReentry = Boolean(
    activePlayer &&
    lastGreetedNodeRef.current &&
    lastGreetedNodeRef.current.turn === gameState?.turn &&
    lastGreetedNodeRef.current.playerIndex === activePlayerIndex &&
    lastGreetedNodeRef.current.position === activePlayer.position
  );

  useEffect(() => {
    if (activeModal?.type === 'building' && activePlayer && gameState) {
      lastGreetedNodeRef.current = {
        turn: gameState.turn,
        playerIndex: activePlayerIndex,
        position: activePlayer.position,
      };
    }
  }, [activeModal?.type, activePlayer?.position, activePlayerIndex, gameState?.turn]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    if (!gameState || !activePlayer) return;
    if (typeof window !== 'undefined') {
      (window as any).__openBuilding = (buildingId: string, playerOverrides?: any) => {
        const node = campaign?.map.nodes.find((n) => n.buildingId === buildingId);
        if (node && activePlayer) {
          const newPlayers = [...gameState.players];
          newPlayers[activePlayerIndex] = {
            ...activePlayer,
            position: node.id,
            ...(playerOverrides || {})
          };
          setGameState({ ...gameState, players: newPlayers });
          openModal({ type: 'building' });
        }
      };
      (window as any).__triggerAppraisalDilemma = (dilemma?: any) => {
        if (activePlayer) {
          const newPlayers = [...gameState.players];
          newPlayers[activePlayerIndex] = {
            ...activePlayer,
            pendingMiniGame: dilemma || {
              itemTitle: 'Antique Swiss Tourbillon Pocketwatch',
              options: [
                { type: 'cash', title: 'Quick Escapement Adjustment', description: 'Clean gears for quick tip.', cashAmount: 25 },
                { type: 'standing', title: 'Master Horology Certification', description: 'Authenticate for shop record.', depAmount: 2, mentalAmount: 1 },
                { type: 'item', title: 'Vintage Horological Curio', description: 'Take piece for display.', itemType: 'knick_knack' },
                { type: 'skill', title: 'Study Mechanical Escapement', description: 'Disassemble mechanism.', techSkillAmount: 0.25, mentalAmount: 2 }
              ]
            }
          };
          setGameState({ ...gameState, players: newPlayers });
          openModal({ type: 'building' });
        }
      };
    }
    return () => {
      if (typeof window !== 'undefined') {
        delete (window as any).__openBuilding;
        delete (window as any).__triggerAppraisalDilemma;
      }
    };
  }, [campaign, activePlayer, activePlayerIndex, gameState, openModal, setGameState]);

  if (!gameState) return null;

  if (activePlayer && !activePlayer.turnFlags.hasSeenEvents && activePlayer.turnEvents && activePlayer.turnEvents.length > 0 && gameState.turn > 1) {
    return (
      <TurnEventsQueue 
        events={activePlayer.turnEvents}
        rules={gameState.rules}
        onComplete={() => {
          const newPlayers = [...gameState.players];
          newPlayers[activePlayerIndex] = {
            ...activePlayer,
            turnFlags: { ...activePlayer.turnFlags, hasSeenEvents: true },
          };
          setGameState({ ...gameState, players: newPlayers });
        }}
      />
    );
  }

  const isWeekend = Boolean(activePlayer && !activePlayer.turnFlags.hasSeenWeekend && gameState.turn > 1);
  const isAiTurn = activePlayer?.isAi || false;
  const hudSetting = gameState.rules.hudLayout || 'auto';
  const effectiveHudLayout: 'side' | 'top' = hudSetting === 'auto'
    ? (isLandscape ? 'side' : 'top')
    : hudSetting;
  const isAuthenticCurvedBoard = gameState.rules.authenticCurvedPaths !== false && Boolean(campaign.map.authenticNodes);
  const showBottomCenterClock = Boolean(activePlayer && (isAuthenticCurvedBoard || effectiveHudLayout === 'side'));

  return (
    <div className={`app-container app-container--${effectiveHudLayout}-hud ${effectiveHudLayout === 'side' ? `app-container--side-${hudFoldState}` : ''}`}>
      <Dashboard
        gameState={gameState}
        player={activePlayer}
        turn={gameState.turn}
        economicIndex={gameState.economicIndex}
        economicReading={gameState.economicReading ?? gameState.economicIndex}
        economicTrend={gameState.economicTrend}
        hoursPerTurn={campaign.config.timeRules.hoursPerTurn}
        campaign={campaign}
        activeLogFilter={activeLogFilter}
        onSelectLogFilter={(filter) => {
          setActiveLogFilter(filter);
          if (filter) {
            handleOpenLog();
          }
        }}
        onOpenAttributeCard={(attrId) => setSelectedHudAttribute(attrId)}
        onOpenInventory={handleOpenInventory}
        onOpenGoals={handleOpenGoals}
        onOpenSettings={() => openModal({ type: 'settings' })}
        layout={effectiveHudLayout}
        foldState={hudFoldState}
        onToggleFold={setHudFoldState}
      />
      <main className={`game-viewport ${gameState.rules.guiStyle === 'authentic' ? 'game-viewport--authentic' : ''}`}>
        {selectedHudAttribute && activePlayer && (
          <HudAttributeInfoModal
            attributeId={selectedHudAttribute}
            player={activePlayer}
            rules={gameState.rules}
            gameState={gameState}
            campaign={campaign}
            turn={gameState.turn}
            economicIndex={gameState.economicIndex}
            economicReading={gameState.economicReading ?? gameState.economicIndex}
            economicTrend={gameState.economicTrend}
            hoursPerTurn={campaign.config.timeRules.hoursPerTurn}
            onClose={() => setSelectedHudAttribute(null)}
            onOpenFilteredLog={(filter) => {
              setSelectedHudAttribute(null);
              setActiveLogFilter(filter);
              handleOpenLog();
            }}
          />
        )}
        {isWeekend && activePlayer && (
          <WeekendScreen
            player={activePlayer}
            turn={gameState.turn}
            rules={gameState.rules}
            onSelectCard={(cardId: string) => {
              handleAction({ type: 'resolve_weekend', cardId });
            }}
            onStartWeek={() => {
              const newPlayers = [...gameState.players];
              newPlayers[activePlayerIndex] = {
                ...activePlayer,
                turnFlags: { ...activePlayer.turnFlags, hasSeenWeekend: true },
              };
              setGameState({ ...gameState, players: newPlayers });
            }}
          />
        )}
        <AnimationLayer 
          animations={floatingAnims} 
          onAnimationComplete={removeAnim} 
        />
        <div className={`map-container flex-grow relative overflow-hidden bg-black ${isAiTurn ? 'pointer-events-none' : ''}`}>
          <ErrorBoundary fallbackTitle="Map renderer error">
            <GameMap 
              campaign={campaign} 
              players={gameState.players} 
              activePlayerIndex={activePlayerIndex}
              onNodeClick={isAiTurn ? () => {} : (nodeId) => {
                const activeP = gameState?.players?.[activePlayerIndex];
                if (activeP && (activeP.pendingMiniGame || activeP.pendingAppraisalDilemma)) {
                  return;
                }
                if (isAnimating) {
                  handleNodeClick(nodeId);
                  return;
                }
                closeModal();
                handleNodeClick(nodeId);
              }}
              authenticCurvedPaths={gameState.rules.authenticCurvedPaths}
              guiStyle={gameState.rules.guiStyle}
              enteredBuildingId={(!isTravelling && activeModal?.type === 'building') ? currentBuildingId : null}
              busyLocations={gameState.busyLocations}
            />
          </ErrorBoundary>
        </div>

        {/* Dynamic Money Badge in Side HUD mode (suppressed in authentic GUI mode) */}
        {effectiveHudLayout === 'side' && gameState.rules.guiStyle !== 'authentic' && activePlayer && (
          <div 
            className={`dynamic-money-badge ${activeModal?.type === 'building' && currentBuildingId ? 'dynamic-money-badge--in-location' : 'dynamic-money-badge--center-stage'}`} 
            id="stat-money"
            data-testid="stat-money"
            title={`Money: $${activePlayer.money}`}
            style={{ pointerEvents: 'none' }}
          >
            <span className="dynamic-money-badge__icon">💰</span>
            <span className="dynamic-money-badge__value">${activePlayer.money}</span>
          </div>
        )}

        {/* Authentic Cash Calculator (shown in authentic GUI mode when inside a building location) */}
        {gameState.rules.guiStyle === 'authentic' && activeModal?.type === 'building' && currentBuildingId && activePlayer && (
          <AuthenticCashCalculator 
            player={activePlayer} 
          />
        )}

        {/* Unified Bottom Center Clock Widget (shown when authentic curved board, or in Side HUD mode) */}
        {showBottomCenterClock && activePlayer && (
          <div 
            className={`bottom-center-clock ${
              gameState.rules.guiStyle === 'authentic' 
                ? 'bottom-center-clock--authentic' 
                : !isAuthenticCurvedBoard 
                  ? `bottom-center-clock--schematic ${activeModal?.type === 'building' && currentBuildingId ? 'bottom-center-clock--in-location' : ''}` 
                  : ''
            }`} 
            data-testid="bottom-center-clock"
            title={`Hours: ${formatQuarterHours(activePlayer.hoursRemaining)} / ${campaign.config.timeRules.hoursPerTurn} hrs`}
            onClick={() => setSelectedHudAttribute('time')}
            style={{ cursor: 'pointer' }}
          >
            <div className="clock-face">
              {(() => {
                const totalHours = campaign.config.timeRules.hoursPerTurn;
                const spentPct = Math.max(0, Math.min(100, ((totalHours - activePlayer.hoursRemaining) / totalHours) * 100));
                const smoothMin = Math.max(0, spentPct - 0.25);
                const smoothMax = Math.min(100, spentPct + 0.25);
                return (
                  <div 
                    className="clock-dial"
                    style={{
                      background: `conic-gradient(#ff3333 0%, #ff3333 ${smoothMin}%, #ffffff ${smoothMax}%, #ffffff 100%)`
                    }}
                  >
                    <div 
                      className="clock-hand" 
                      style={{ transform: `rotate(${(spentPct / 100) * 360}deg)` }} 
                    />
                  </div>
                );
              })()}
              <span className="clock-face-number" data-testid="clock-face-number" dir="ltr">
                {formatQuarterHours(activePlayer.hoursRemaining)}
              </span>
            </div>
            <div className="clock-digital-badge" id="hud-clock-digital">
              {t('dashboard.weekNumber', { turn: gameState.turn, defaultValue: `Week #${gameState.turn}` })}
            </div>
          </div>
        )}

        {/* Hidden activity log container preserves DOM presence for assertions and categorizers */}
        <div style={{ display: 'none' }} aria-hidden="true" data-testid="game-log-hidden-container">
          <GameLog 
            entries={logs} 
            players={gameState.players} 
            activeFilter={activeLogFilter} 
            onSelectFilter={setActiveLogFilter}
          />
        </div>

        {(!activeModal || (activeModal.type === 'building' && !currentBuildingId)) && activePlayer && (
          <CenterWalkAnimation
            characterIndex={activePlayer.characterIndex ?? 0}
            clothesType={activePlayer.inventory?.selectedClothes || 'casual'}
            isWalking={isTravelling}
            pixelated={gameState.rules.pixelatedSprites ?? true}
            removeBg={gameState.rules.removeCharacterBg ?? true}
            onClick={() => handleOpenInventory()}
          />
        )}

        {activeModal?.type === 'building' && currentBuildingId && !isWeekend && (
          <ErrorBoundary fallbackTitle="Building view error" onReset={closeModal} resetLabel="Close">
            <BuildingModal
            player={gameState.players[activePlayerIndex]}
            campaign={campaign}
            currentBuildingId={currentBuildingId}
            turn={gameState.turn}
            economicIndex={gameState.economicIndex}
            rules={gameState.rules}
            pawnShopItemsForSale={gameState.pawnShopItemsForSale}
            economySimulation={gameState.economySimulation}
            gameSeed={gameState.gameSeed ?? gameState.rngState}
            busyLocations={gameState.busyLocations}
            onAction={handleAction}
            onOpenInventory={handleOpenInventory}
            isReentry={isReentry}
            onClose={() => {
              closeModal();
              const p = gameState.players[activePlayerIndex];
              if (p && p.hoursRemaining <= 0) {
                handleAction({ type: 'end-turn' });
              } else if (p && gameState.rules.reenterCurrentLocationCost) {
                handleAction({ type: 'exit_building' });
              }
            }}
          />
          </ErrorBoundary>
        )}

        {/* Fallback for appraisal dilemma / workplace initiative / park encounter mini-games */}
        {activePlayer && (activePlayer.pendingMiniGame || activePlayer.pendingAppraisalDilemma) && activeModal?.type !== 'building' && (() => {
          const dilemma = (activePlayer.pendingMiniGame || activePlayer.pendingAppraisalDilemma)!;
          if (dilemma.gameType === 'park_hazard') {
            const hazardCard = dilemma.options[0];
            if (hazardCard?.cardId === 'hazard_pickpocket' && (hazardCard.cashAmount ?? 0) < 0) {
              return (
                <StreetRobberyModal
                  lostAmount={Math.abs(hazardCard.cashAmount || 0)}
                  location={t('building.park', { defaultValue: 'Park' })}
                  modifications={hazardCard.mentalAmount ? [{ stat: 'mental', diff: hazardCard.mentalAmount }] : []}
                  isHelpfulUI={gameState.rules?.helpfulUI ?? true}
                  rules={gameState.rules}
                  onClose={() => handleAction({ type: 'resolve_mini_game', choiceIndex: 0 })}
                />
              );
            }
            return (
              <ParkHazardModal
                hazard={hazardCard}
                onClose={() => handleAction({ type: 'resolve_mini_game', choiceIndex: 0 })}
              />
            );
          }
          return (
            <AppraisalDilemmaModal
              dilemma={dilemma}
              player={activePlayer}
              campaign={campaign}
              onSelectOption={(idx) => handleAction({ type: 'resolve_mini_game', choiceIndex: idx })}
              onRedraw={() => handleAction({ type: 'redraw_initiative' })}
            />
          );
        })()}

        {activeModal?.type === 'newspaper' && (
          <NewspaperModal 
            headline={activePlayer?.newspaperHeadline || null} 
            onClose={closeModal} 
            rules={gameState.rules}
          />
        )}

        {activeModal?.type === 'diploma' && (
          <AuthenticDiplomaModal
            degreeName={activeModal.degreeName || 'University Degree'}
            playerName={activeModal.playerName || activePlayer?.name || 'Player'}
            onClose={closeModal}
            rules={gameState.rules}
          />
        )}

        {activeModal?.type === 'lottery' && (
          <AuthenticLotteryModal
            prizeAmount={activeModal.prizeAmount}
            onClose={closeModal}
            rules={gameState.rules}
          />
        )}

        {activeModal?.type === 'inventory' && activePlayer && (
          <InventoryModal
            player={activePlayer}
            campaign={campaign}
            turn={gameState.turn}
            onAction={handleAction}
            onClose={closeModal}
            rules={gameState.rules}
            onOpenGoals={() => handleOpenGoals()}
            onOpenDiploma={handleOpenDiploma}
            onOpenLottery={handleOpenLottery}
            onOpenLog={handleOpenLog}
            scrollToSection={activeModal.section || null}
          />
        )}

        {activeModal?.type === 'goals' && (
          <AuthenticGoalsModal
            players={gameState.players}
            activePlayerIndex={activePlayerIndex}
            campaign={campaign}
            rules={gameState.rules}
            onClose={closeModal}
            onOpenStatus={() => handleOpenInventory()}
            initialSelectedPlayer={activeModal.playerIndex ?? activePlayerIndex}
          />
        )}

        {activeModal?.type === 'settings' && (
          <SettingsModal 
            gameState={gameState} 
            setGameState={setGameState} 
            campaign={campaign}
            replayData={replayData}
            onRecordDebugAction={recordReplayAction}
            onClose={closeModal} 
            onOpenLog={handleOpenLog}
            logCount={logs.length}
            onQuitGame={() => {
              clearAutoSave();
              onQuitToTitle();
            }}
          />
        )}

        {activeModal?.type === 'log' && (
          <div 
            className={`building-modal ${gameState.rules.authenticCurvedPaths !== false ? 'building-modal--curved' : 'building-modal--schematic'}`}
            style={{ zIndex: 55, display: 'flex', flexDirection: 'column' }}
            data-testid="log-window"
          >
            <button 
              className="building-modal__close" 
              onClick={closeModal}
              aria-label="Close"
              data-testid="log-modal-close"
            >
              &times;
            </button>
            <div className="building-modal__header">
              <div className="building-modal__face">📜</div>
              <div className="building-modal__title-group">
                <h2>{t('gameLog.title', { defaultValue: 'Activity Log' })}</h2>
              </div>
            </div>
            <div className="building-modal__content building-modal-content" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                <GameLog 
                  entries={logs} 
                  players={gameState.players} 
                  activeFilter={activeLogFilter} 
                  onSelectFilter={setActiveLogFilter}
                />
              </div>
            </div>
          </div>
        )}

        {streetRobberyNotice && (
          <StreetRobberyModal
            lostAmount={streetRobberyNotice.lostAmount}
            location={streetRobberyNotice.location}
            modifications={streetRobberyNotice.modifications}
            isHelpfulUI={gameState.rules.helpfulUI ?? true}
            rules={gameState.rules}
            onClose={() => {
              if (streetRobberyNotice.onConfirm) {
                streetRobberyNotice.onConfirm();
              } else {
                setStreetRobberyNotice(null);
              }
            }}
          />
        )}
      </main>
    </div>
  );
};
