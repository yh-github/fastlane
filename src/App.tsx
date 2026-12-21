import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { TitleScreen } from './ui/TitleScreen';
import { SetupScreen } from './ui/SetupScreen';
import { GameOverScreen } from './ui/GameOverScreen';
import { GameSession } from './ui/GameSession';
import { OrientationPrompt } from './ui/OrientationPrompt';
import { ResumePromptModal } from './ui/ResumePromptModal';
import { attemptLockLandscape } from './hooks/useScreenOrientation';
import { usePwaUpdate } from './hooks/usePwaUpdate';
import { loadCampaign, type CampaignBundle } from './engine/dataLoader';
import { createInitialGameState, type GameState, type PlayerConfig } from './engine/gameState';
import { processTurnStart } from './engine/turnProcessor';
import { generateRandomSeed } from './utils/rng';
import type { ReplayData } from './engine/replayTypes';
import type { LogEntry } from './hooks/gameEngine';
import type { ActiveModal } from './types/modal';
import { loadAutoSave, clearAutoSave, type AutoSaveData } from './utils/saveManager';

export default function App() {
  const { t } = useTranslation();
  const [screen, setScreen] = useState<'title' | 'setup' | 'playing' | 'game-over'>('title');
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [campaign, setCampaign] = useState<CampaignBundle | null>(null);
  const [isLoadingCampaign, setIsLoadingCampaign] = useState(false);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [initialGameState, setInitialGameState] = useState<GameState | null>(null);
  const [initialLogs, setInitialLogs] = useState<LogEntry[] | undefined>(undefined);
  const [initialReplayData, setInitialReplayData] = useState<ReplayData | null | undefined>(undefined);
  const [initialActivePlayerIndex, setInitialActivePlayerIndex] = useState<number | undefined>(undefined);
  const [initialActiveModal, setInitialActiveModal] = useState<ActiveModal | undefined>(undefined);
  const [isResumed, setIsResumed] = useState<boolean>(false);
  const [savedGame, setSavedGame] = useState<AutoSaveData | null>(null);
  const [showResumeModal, setShowResumeModal] = useState<boolean>(false);
  const [gameSessionKey, setGameSessionKey] = useState(0);
  const [gameOverInfo, setGameOverInfo] = useState<{
    playerName: string;
    turn: number;
    replayData: ReplayData | null;
  } | null>(null);
  const { updateAvailable, applyUpdate } = usePwaUpdate();
  const [dismissedUpdateBanner, setDismissedUpdateBanner] = useState(false);
  const autoAppliedTitleUpdateRef = useRef(false);

  // Automatically apply waiting PWA updates while on the Title Screen so fresh sessions run latest code
  useEffect(() => {
    if (screen === 'title' && updateAvailable && !autoAppliedTitleUpdateRef.current) {
      autoAppliedTitleUpdateRef.current = true;
      applyUpdate();
    }
  }, [screen, updateAvailable, applyUpdate]);

  // Re-surface update banner if a new update arrives
  useEffect(() => {
    if (updateAvailable) {
      setDismissedUpdateBanner(false);
    }
  }, [updateAvailable]);

  // Check for auto-saved game on initial load
  useEffect(() => {
    const existing = loadAutoSave();
    if (existing) {
      setSavedGame(existing);
      setShowResumeModal(true);
    }
  }, []);

  const handleStartCampaign = async (campaignId: string) => {
    attemptLockLandscape();
    setSelectedCampaignId(campaignId);
    setIsLoadingCampaign(true);
    setLoadingError(null);
    try {
      const bundle = await loadCampaign(campaignId);
      setCampaign(bundle);
      setIsLoadingCampaign(false);
      setScreen('setup');
    } catch (err: any) {
      console.error('[App] Campaign load failed:', err);
      setLoadingError(err.message || t('app.failedToLoadCampaign', { defaultValue: 'Failed to load campaign' }));
      setIsLoadingCampaign(false);
    }
  };

  const handleResumeGame = async (saveToResume?: AutoSaveData) => {
    const targetSave = saveToResume || savedGame;
    if (!targetSave) return;
    attemptLockLandscape();
    setSelectedCampaignId(targetSave.campaignId);
    setIsLoadingCampaign(true);
    setLoadingError(null);
    setShowResumeModal(false);
    try {
      const bundle = await loadCampaign(targetSave.campaignId);
      setCampaign(bundle);
      setInitialGameState(targetSave.gameState);
      setInitialLogs(targetSave.logs);
      setInitialReplayData(targetSave.replayData ?? null);
      setInitialActivePlayerIndex(targetSave.activePlayerIndex ?? 0);
      setInitialActiveModal(targetSave.activeModal ?? null);
      setIsResumed(true);
      setGameSessionKey(prev => prev + 1);
      if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      if (typeof window !== 'undefined') {
        window.scrollTo(0, 0);
      }
      setScreen('playing');
      setIsLoadingCampaign(false);
    } catch (err: any) {
      console.error('[App] Failed to resume game:', err);
      setLoadingError(err.message || t('app.failedToResumeGame', { defaultValue: 'Failed to resume game' }));
      setIsLoadingCampaign(false);
    }
  };

  const handleDiscardSave = () => {
    clearAutoSave();
    setSavedGame(null);
    setShowResumeModal(false);
  };

  const handleSetupConfirm = (playersConfig: PlayerConfig[]) => {
    attemptLockLandscape();
    if (!campaign) return;
    // Clear old autosave when starting a fresh game
    clearAutoSave();
    setSavedGame(null);
    setIsResumed(false);
    setInitialLogs(undefined);
    setInitialReplayData(undefined);
    setInitialActivePlayerIndex(undefined);
    setInitialActiveModal(undefined);

    const randomSeed = generateRandomSeed();
    let savedCurvedBoard: boolean | undefined = undefined;
    try {
      const stored = localStorage.getItem('fastlane_curved_board');
      if (stored !== null) {
        savedCurvedBoard = stored === 'true';
      }
    } catch {
      // ignore
    }
    let savedHudLayout: 'auto' | 'side' | 'top' | undefined = undefined;
    try {
      const stored = localStorage.getItem('fastlane_hud_layout');
      if (stored === 'auto' || stored === 'side' || stored === 'top') {
        savedHudLayout = stored;
      }
    } catch {
      // ignore
    }
    let savedWorkConsoleStyle: 'popup' | 'flanking' | undefined = undefined;
    try {
      const stored = localStorage.getItem('fastlane_work_console_style');
      if (stored === 'popup' || stored === 'flanking') {
        savedWorkConsoleStyle = stored;
      }
    } catch {
      // ignore
    }
    let savedGuiStyle: 'generated' | 'authentic' | undefined = undefined;
    try {
      const stored = localStorage.getItem('fastlane_gui_style');
      if (stored === 'generated' || stored === 'authentic') {
        const isSupported = campaign.config.supportedGuiStyles ? campaign.config.supportedGuiStyles.includes(stored) : true;
        if (isSupported) {
          savedGuiStyle = stored;
        }
      }
    } catch {
      // ignore
    }
    const initialRules = {
      ...(savedCurvedBoard !== undefined ? { authenticCurvedPaths: savedCurvedBoard } : {}),
      ...(savedHudLayout !== undefined ? { hudLayout: savedHudLayout } : {}),
      ...(savedWorkConsoleStyle !== undefined ? { workConsoleStyle: savedWorkConsoleStyle } : {}),
      ...(savedGuiStyle !== undefined ? { guiStyle: savedGuiStyle } : {})
    };
    const baseInitialState = createInitialGameState(
      campaign,
      playersConfig,
      'node_low_cost',
      Object.keys(initialRules).length > 0 ? initialRules : undefined,
      randomSeed
    );
    const firstTurnState = processTurnStart({ ...baseInitialState, phase: 'playing' }, campaign);
    setInitialGameState(firstTurnState);
    setGameSessionKey(prev => prev + 1);
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
    setScreen('playing');
  };

  let screenContent = null;

  if (isLoadingCampaign) {
    screenContent = <div className="loading-screen">{t('app.loadingCampaign', { defaultValue: 'Loading campaign data…' })}</div>;
  } else if (loadingError) {
    screenContent = <div className="error-screen">{t('app.errorPrefix', { message: loadingError, defaultValue: `Error: ${loadingError}` })}</div>;
  } else if (screen === 'title') {
    screenContent = (
      <TitleScreen
        onStartGame={handleStartCampaign}
      />
    );
  } else if (screen === 'setup') {
    if (campaign) {
      screenContent = (
        <SetupScreen
          key={campaign.config.name || selectedCampaignId || 'setup'}
          winConditions={campaign.config.winConditions}
          onConfirm={handleSetupConfirm}
        />
      );
    }
  } else if (screen === 'game-over') {
    screenContent = (
      <GameOverScreen
        playerName={gameOverInfo?.playerName || 'Player 1'}
        turn={gameOverInfo?.turn || 1}
        replayData={gameOverInfo?.replayData || null}
        onPlayAgain={() => {
          clearAutoSave();
          setSavedGame(null);
          setIsResumed(false);
          setScreen('title');
          setInitialGameState(null);
        }}
      />
    );
  } else if (screen === 'playing' && campaign && initialGameState) {
    screenContent = (
      <GameSession
        key={gameSessionKey}
        campaign={campaign}
        campaignId={selectedCampaignId || campaign.config.name}
        initialGameState={initialGameState}
        initialLogs={initialLogs}
        initialReplayData={initialReplayData}
        initialActivePlayerIndex={initialActivePlayerIndex}
        initialActiveModal={initialActiveModal}
        isResumed={isResumed}
        onGameOver={(info) => {
          clearAutoSave();
          setSavedGame(null);
          setGameOverInfo(info);
          setScreen('game-over');
        }}
        onQuitToTitle={() => {
          clearAutoSave();
          setSavedGame(null);
          setIsResumed(false);
          setScreen('title');
          setInitialGameState(null);
        }}
      />
    );
  }

  return (
    <ErrorBoundary
      fallbackTitle={t('app.errorBoundaryTitle', { defaultValue: 'The Fast Lane encountered an error' })}
      onReset={() => window.location.reload()}
      resetLabel={t('app.reloadGame', { defaultValue: 'Reload Game' })}
    >
      <OrientationPrompt />
      {screen !== 'title' && updateAvailable && !dismissedUpdateBanner && (
        <div
          data-testid="pwa-update-banner"
          style={{
            position: 'fixed',
            top: '10px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'linear-gradient(135deg, #065f46 0%, #047857 100%)',
            color: '#ecfdf5',
            border: '1px solid #34d399',
            borderRadius: '999px',
            padding: '6px 12px',
            boxShadow: '0 4px 16px rgba(0,0,0,0.45)',
            fontSize: '0.82rem',
            fontWeight: 700,
          }}
        >
          <button
            type="button"
            data-testid="btn-apply-pwa-update"
            onClick={() => applyUpdate()}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              font: 'inherit',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            {t('app.pwaUpdateBanner', { defaultValue: '🚀 New version ready — Tap to update' })}
          </button>
          <button
            type="button"
            data-testid="btn-dismiss-pwa-update"
            aria-label={t('app.dismissUpdateNotice', { defaultValue: 'Dismiss update notice' })}
            onClick={() => setDismissedUpdateBanner(true)}
            style={{
              background: 'rgba(0,0,0,0.25)',
              border: 'none',
              color: '#d1fae5',
              borderRadius: '999px',
              width: '20px',
              height: '20px',
              cursor: 'pointer',
              lineHeight: 1,
              fontSize: '0.75rem',
            }}
          >
            ✕
          </button>
        </div>
      )}
      {screenContent}
      {showResumeModal && savedGame && (
        <ResumePromptModal
          savedGame={savedGame}
          onResume={() => handleResumeGame(savedGame)}
          onStartNew={() => setShowResumeModal(false)}
          onDiscard={handleDiscardSave}
          onClose={() => setShowResumeModal(false)}
        />
      )}
    </ErrorBoundary>
  );
}
