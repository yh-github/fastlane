import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { TitleScreen } from './ui/TitleScreen';
import { SetupScreen } from './ui/SetupScreen';
import { GameOverScreen } from './ui/GameOverScreen';
import type { GameOverInfo } from './ui/GameSession';
import { AuthenticSetupScreen } from './ui/authentic/AuthenticSetupScreen';
import { AuthenticWinnerScreen } from './ui/authentic/AuthenticWinnerScreen';
import { loadDisplayChoices, resolveDisplaySettings } from './hooks/useDisplaySettings';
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
import { loadAutoSave, clearAutoSave, exportReplayToFile, type AutoSaveData } from './utils/saveManager';

// The map renderer and the building views are most of the code, and the title screen needs none of it
const loadGameSession = () => import('./ui/GameSession');
const GameSession = lazy(() => loadGameSession().then(m => ({ default: m.GameSession })));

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
  const [importedSave, setImportedSave] = useState<AutoSaveData | null>(null);
  const retryLoadRef = useRef<() => void>(() => {});
  const [gameSessionKey, setGameSessionKey] = useState(0);
  const [gameOverInfo, setGameOverInfo] = useState<GameOverInfo | null>(null);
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

  // Fetch the game itself while the player is still choosing
  useEffect(() => {
    const timer = setTimeout(() => {
      loadGameSession().catch(() => {}); // Starting the game tries again and reports the problem
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  // Check for auto-saved game on initial load
  useEffect(() => {
    const existing = loadAutoSave();
    if (existing) {
      setSavedGame(existing);
      setShowResumeModal(true);
    }
  }, []);

  const handleStartCampaign = async (campaignId: string) => {
    retryLoadRef.current = () => { void handleStartCampaign(campaignId); };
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
    retryLoadRef.current = () => { void handleResumeGame(targetSave); };
    setImportedSave(null);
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
    const baseInitialState = createInitialGameState(
      campaign,
      playersConfig,
      'node_low_cost',
      undefined,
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

  const handlePlayAgain = () => {
    clearAutoSave();
    setSavedGame(null);
    setIsResumed(false);
    setScreen('title');
    setInitialGameState(null);
  };

  /** The game stays saved, so it can be continued from the title screen. */
  const handleQuitToTitle = () => {
    setSavedGame(loadAutoSave());
    setIsResumed(false);
    setInitialGameState(null);
    setScreen('title');
  };

  const backToTitle = () => {
    setLoadingError(null);
    setScreen('title');
  };

  const replacesSaveNotice = savedGame
    ? t('setupScreen.replacesSave', {
        turn: savedGame.gameState.turn,
        defaultValue: `Starting a new life replaces your saved game (week ${savedGame.gameState.turn}).`,
      })
    : null;

  const loadingScreen = (
    <div className="loading-screen">{t('app.loadingCampaign', { defaultValue: 'Loading campaign data…' })}</div>
  );
  const isAuthentic = campaign !== null && resolveDisplaySettings(campaign, loadDisplayChoices()).guiStyle === 'authentic';
  let screenContent = null;

  if (isLoadingCampaign) {
    screenContent = loadingScreen;
  } else if (loadingError) {
    screenContent = (
      <div className="error-screen" role="alert">
        <h2>{t('app.failedToLoadCampaign', { defaultValue: 'Failed to load campaign' })}</h2>
        <p>{t('app.checkConnection', { defaultValue: 'Check your internet connection and try again.' })}</p>
        <p className="error-screen__details">{t('app.errorPrefix', { message: loadingError, defaultValue: `Error: ${loadingError}` })}</p>
        <div className="error-screen__actions">
          <button type="button" data-testid="btn-load-retry" onClick={() => retryLoadRef.current()}>
            {t('app.retry', { defaultValue: 'Try Again' })}
          </button>
          <button type="button" data-testid="btn-load-back" onClick={backToTitle}>
            {t('app.back', { defaultValue: 'Back' })}
          </button>
        </div>
      </div>
    );
  } else if (screen === 'title') {
    screenContent = (
      <TitleScreen
        onStartGame={handleStartCampaign}
        initialCampaignId={selectedCampaignId}
        savedGame={savedGame}
        onContinue={() => handleResumeGame()}
        onImportSave={setImportedSave}
      />
    );
  } else if (screen === 'setup') {
    const { exactSierraRules, fixSierraBugs } = campaign?.config.gameRules ?? {};
    if (campaign && isAuthentic && exactSierraRules && !fixSierraBugs) {
      // QoL Improved and later editions allow named players and several opponents, which the original screens cannot ask for
      screenContent = (
        <>
          <AuthenticSetupScreen key={campaign.id} onConfirm={handleSetupConfirm} />
          {replacesSaveNotice && <p className="setup-notice-bar" data-testid="setup-notice">{replacesSaveNotice}</p>}
        </>
      );
    } else if (campaign) {
      screenContent = (
        <SetupScreen
          key={campaign.id}
          winConditions={campaign.config.winConditions}
          onConfirm={handleSetupConfirm}
          onBack={backToTitle}
          notice={replacesSaveNotice}
        />
      );
    }
  } else if (screen === 'game-over') {
    const { winner = { name: 'Player 1' }, turn = 1, replayData = null } = gameOverInfo ?? {};
    screenContent = isAuthentic ? (
      <AuthenticWinnerScreen
        winner={winner}
        turn={turn}
        onPlayAgain={handlePlayAgain}
        onExportReplay={replayData ? () => exportReplayToFile(replayData) : undefined}
      />
    ) : (
      <GameOverScreen
        playerName={winner.name || 'Player 1'}
        turn={turn}
        replayData={replayData}
        onPlayAgain={handlePlayAgain}
      />
    );
  } else if (screen === 'playing' && campaign && initialGameState) {
    screenContent = (
      <GameSession
        key={gameSessionKey}
        campaign={campaign}
        campaignId={selectedCampaignId || campaign.id}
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
        onQuitToTitle={handleQuitToTitle}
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
      <Suspense fallback={loadingScreen}>{screenContent}</Suspense>
      {showResumeModal && savedGame && (
        <ResumePromptModal
          savedGame={savedGame}
          onResume={() => handleResumeGame(savedGame)}
          onStartNew={() => setShowResumeModal(false)}
          onDiscard={handleDiscardSave}
          onClose={() => setShowResumeModal(false)}
        />
      )}
      {importedSave && (
        <ResumePromptModal
          savedGame={importedSave}
          isImport
          replacesSave={savedGame !== null}
          onResume={() => handleResumeGame(importedSave)}
          onStartNew={() => setImportedSave(null)}
          onClose={() => setImportedSave(null)}
        />
      )}
    </ErrorBoundary>
  );
}
