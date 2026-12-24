import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type GameState } from '../engine/gameState';
import { type CampaignBundle } from '../engine/dataLoader';
import type { ReplayData } from '../engine/replayTypes';
import type { LogEntry } from '../hooks/gameEngine';
import type { ControllerAction } from '../engine/gameController';
import type { DisplaySettings } from '../engine/displaySettings';
import { supportsGuiStyle } from '../hooks/useDisplaySettings';
import { GRAPHICS_SETTINGS, INTERFACE_SETTINGS, type SettingItem } from './settings/settingItems';
import { SettingRow } from './settings/SettingRow';
import { SettingsCategory } from './settings/SettingsCategory';
import { exportReplayToFile, exportSaveToFile } from '../utils/saveManager';
import { usePwaUpdate } from '../hooks/usePwaUpdate';
import { APP_VERSION_STAMP } from '../pwa/buildInfo';

const DebugEventsModal = lazy(() => import('./DebugEventsModal').then(m => ({ default: m.DebugEventsModal })));

interface SettingsModalProps {
  gameState: GameState;
  displaySettings: DisplaySettings;
  onChangeDisplay: (change: Partial<DisplaySettings>) => void;
  onAction: (action: ControllerAction) => void;
  campaign?: CampaignBundle;
  replayData?: ReplayData | null;
  onClose: () => void;
  onOpenLog?: () => void;
  /** Recorded in exported saves, so an imported game continues as it was. */
  logs?: LogEntry[];
  activePlayerIndex?: number;
  onQuitGame?: () => void;
}

export function SettingsModal({ gameState, displaySettings, onChangeDisplay, onAction, campaign, replayData, onClose, onOpenLog, logs, activePlayerIndex, onQuitGame }: SettingsModalProps) {
  const logCount = logs?.length;
  const { t, i18n } = useTranslation();
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [isDebugModalOpen, setIsDebugModalOpen] = useState(false);
  const [showQuitConfirm, setShowQuitConfirm] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const { updateAvailable, isChecking, checkForUpdates, applyUpdate } = usePwaUpdate();
  const [updateCheckStatus, setUpdateCheckStatus] = useState<'ready' | 'upToDate' | null>(null);

  const toggleCategory = (catId: string) => {
    setCollapsedCategories(prev => ({
      ...prev,
      [catId]: !prev[catId]
    }));
  };

  const scrollToCategory = (catId: string) => {
    setCollapsedCategories(prev => {
      if (prev[catId]) {
        return { ...prev, [catId]: false };
      }
      return prev;
    });
    setTimeout(() => {
      const el = document.querySelector(`[data-testid="category-header-${catId}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const renderSetting = (item: SettingItem) => (
    <SettingRow
      key={item.key}
      item={item}
      rules={gameState.rules}
      displaySettings={displaySettings}
      onAction={onAction}
      onChangeDisplay={onChangeDisplay}
      unavailable={item.key === 'guiStyle' && campaign && !supportsGuiStyle(campaign, 'authentic')
        ? ['guiStyleUnsupported', 'Authentic 1990 VGA view is not supported by this campaign']
        : undefined}
    />
  );

  const handleExportReplay = () => {
    if (!replayData) return;
    exportReplayToFile(replayData);
  };

  const handleExportSave = () => {
    exportSaveToFile({
      version: 1,
      campaignId: campaign?.id || gameState.campaignId,
      gameState,
      logs,
      replayData,
      activePlayerIndex,
      timestamp: Date.now()
    });
  };

  return (
    <>
      <div className="fullscreen-overlay settings-modal-overlay" style={{ zIndex: 9999 }}>
        <div 
          className={`building-modal settings-modal-content ${isFullscreen ? 'settings-modal-content--fullscreen' : ''}`}
          data-testid="settings-modal-content"
          style={{ display: 'flex', flexDirection: 'column' }}
        >
          <button className="building-modal__close settings-modal__close" onClick={onClose} aria-label={t('common.close', { defaultValue: 'Close' })}>×</button>
          <button 
            type="button"
            className="settings-modal__fullscreen-btn"
            data-testid="btn-settings-fullscreen"
            onClick={() => setIsFullscreen(prev => !prev)}
            title={isFullscreen ? t('settings.exitFullscreen', { defaultValue: 'Exit Full Screen' }) : t('settings.enterFullscreen', { defaultValue: 'Full Screen' })}
          >
            {isFullscreen ? '🗗' : '⛶'}
          </button>
          <div className="building-modal__header">
            <div className="building-modal__face">⚙️</div>
            <div className="building-modal__title-group">
              <h2>{t('settings.title', { defaultValue: 'Settings' })}</h2>
            </div>
          </div>

          {/* Quick Jump Category Pills for Touch & Small Screens */}
          <div className="settings-category-nav" role="tablist" aria-label={t('settings.categoriesNav', { defaultValue: 'Settings categories' })}>
            <button
              type="button"
              className="settings-category-nav__pill"
              onClick={() => scrollToCategory('interface')}
              data-testid="pill-goto-interface"
            >
              🧭 {t('settings.categories.interfaceShort', { defaultValue: 'Interface' })}
            </button>
            <button
              type="button"
              className="settings-category-nav__pill"
              onClick={() => scrollToCategory('graphics')}
              data-testid="pill-goto-graphics"
            >
              🎨 {t('settings.categories.graphicsShort', { defaultValue: 'Graphics' })}
            </button>
            {(campaign || replayData || onOpenLog) && (
              <button
                type="button"
                className="settings-category-nav__pill"
                onClick={() => scrollToCategory('developer')}
                data-testid="pill-goto-developer"
              >
                🛠️ {t('settings.categories.developerShort', { defaultValue: 'Developer' })}
              </button>
            )}
          </div>

          <div className="interaction-panel settings-modal__body">
            <SettingsCategory
              id="interface"
              title={<>🧭 {t('settings.categories.interface', { defaultValue: 'Interface & Assistance' })}</>}
              collapsed={!!collapsedCategories.interface}
              onToggle={toggleCategory}
            >
              {/* Mid-Game Language Switcher */}
              <div 
                className="interaction-item settings-item settings-item--fullwidth"
                data-testid="setting-language-toggle"
              >
                <div className="settings-item-row">
                  <div className="settings-item-info">
                    <div className="settings-item-title">🌐 {t('settings.language', { defaultValue: 'Language' })}</div>
                    <div className="settings-item-desc">
                      {t('settings.languageHelp', { defaultValue: 'Select interface language' })}
                    </div>
                  </div>
                  <div className="settings-lang-group">
                    <button
                      type="button"
                      className={`action-panel__btn settings-lang-btn ${(i18n?.language || 'en') === 'en' ? 'settings-lang-btn--active' : ''}`}
                      onClick={() => i18n?.changeLanguage('en')}
                      data-testid="btn-lang-en"
                    >
                      English
                    </button>
                    <button
                      type="button"
                      className={`action-panel__btn settings-lang-btn ${i18n?.language === 'he' ? 'settings-lang-btn--active' : ''}`}
                      onClick={() => i18n?.changeLanguage('he')}
                      data-testid="btn-lang-he"
                    >
                      עברית
                    </button>
                  </div>
                </div>
              </div>
              {INTERFACE_SETTINGS.map(renderSetting)}
            </SettingsCategory>

            <SettingsCategory
              id="graphics"
              title={<>🎨 {t('settings.categories.graphics', { defaultValue: 'Graphics & Sprites' })}</>}
              collapsed={!!collapsedCategories.graphics}
              onToggle={toggleCategory}
            >
              {GRAPHICS_SETTINGS.map(renderSetting)}
            </SettingsCategory>

            {/* --- Category: Developer & Diagnostics --- */}
            {(campaign || replayData || onOpenLog) && (
              <SettingsCategory
                id="developer"
                title={<>🛠️ {t('settings.categories.developer', { defaultValue: 'Developer & Tools' })}</>}
                collapsed={!!collapsedCategories.developer}
                onToggle={toggleCategory}
              >
                {onOpenLog && (
                  <div 
                    className="interaction-item interaction-item--clickable settings-item"
                    onClick={onOpenLog}
                    style={{ border: '1px solid rgba(0, 229, 255, 0.3)' }}
                    data-testid="btn-open-game-log"
                  >
                    <div className="settings-item-row">
                      <div className="settings-item-info">
                        <span style={{ fontWeight: 600, color: 'var(--accent-cyan)' }}>
                          📜 {t('settings.viewGameLog', { defaultValue: 'View Game Activity Log' })}
                        </span>
                      </div>
                      {typeof logCount === 'number' && logCount > 0 && (
                        <div className="settings-item-control">
                          <span style={{
                            background: 'rgba(0, 229, 255, 0.15)',
                            color: 'var(--accent-cyan)',
                            fontSize: '0.75rem',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontWeight: 700
                          }}>
                            {logCount}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {campaign && (
                  <div 
                    className="interaction-item interaction-item--clickable settings-item"
                    onClick={() => setIsDebugModalOpen(true)}
                    style={{ border: '1px solid rgba(0, 229, 255, 0.3)' }}
                    data-testid="btn-open-debug-events"
                  >
                    <div className="settings-item-row">
                      <div className="settings-item-info">
                        <span style={{ fontWeight: 600, color: 'var(--accent-cyan)' }}>
                          🛠️ {t('settings.debugEvents', { defaultValue: 'Debug Events & Economy' })}
                        </span>
                      </div>
                      {(gameState.debugQueue?.length || 0) > 0 && (
                        <div className="settings-item-control">
                          <span style={{
                            background: 'rgba(255, 179, 0, 0.2)',
                            color: 'var(--accent-amber)',
                            fontSize: '0.7rem',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            fontWeight: 700
                          }}>
                            {gameState.debugQueue?.length} Queued
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div
                  className="interaction-item interaction-item--clickable settings-item"
                  onClick={async () => {
                    if (updateAvailable) {
                      applyUpdate();
                      return;
                    }
                    const found = await checkForUpdates();
                    setUpdateCheckStatus(found ? 'ready' : 'upToDate');
                  }}
                  style={{ border: updateAvailable ? '1px solid #34d399' : '1px solid rgba(255, 255, 255, 0.15)' }}
                  data-testid="btn-check-pwa-update"
                >
                  <div className="settings-item-row">
                    <div className="settings-item-info">
                      <span style={{ fontWeight: 600, color: updateAvailable ? '#34d399' : '#e2e8f0' }}>
                        {updateAvailable
                          ? t('settings.pwaUpdateAvailable', { defaultValue: '🚀 Update Available — Tap to Reload' })
                          : isChecking
                            ? t('settings.pwaChecking', { defaultValue: '🔄 Checking for Updates...' })
                            : t('settings.pwaCheckForUpdate', { defaultValue: '🔄 Check for App Update' })}
                      </span>
                      <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontFamily: 'monospace' }}>
                        {t('settings.pwaBuildLabel', { version: APP_VERSION_STAMP, defaultValue: `Build: ${APP_VERSION_STAMP}` })}
                        {updateCheckStatus && !updateAvailable
                          ? ` · ${updateCheckStatus === 'ready'
                            ? t('settings.pwaUpdateReadyStatus', { defaultValue: 'Update ready — tap again to reload' })
                            : t('settings.pwaUpToDateStatus', { defaultValue: 'Up to date' })}`
                          : ''}
                      </span>
                    </div>
                  </div>
                </div>
              </SettingsCategory>
            )}
          </div>

          <div className="settings-modal-footer">
            {replayData && (
              <button className="action-panel__btn" onClick={handleExportReplay}>
                {t('autoSave.exportReplay', { defaultValue: 'Export Replay' })}
              </button>
            )}
            <button className="action-panel__btn" data-testid="btn-export-save" onClick={handleExportSave}>
              {t('autoSave.exportSave', { defaultValue: 'Export Save' })}
            </button>
            {onQuitGame && (
              <button 
                className="action-panel__btn" 
                data-testid="btn-quit-game"
                onClick={() => setShowQuitConfirm(true)}
                style={{
                  backgroundColor: '#dc2626',
                  borderColor: '#ef4444',
                  color: '#fff'
                }}
              >
                🚪 {t('settings.quitGame', { defaultValue: 'Quit Game' })}
              </button>
            )}
            <button className="action-panel__btn settings-modal-footer__close" onClick={onClose} style={{ marginInlineStart: 'auto' }}>
              {t('settings.close', { defaultValue: 'Close' })}
            </button>
          </div>
        </div>

        {showQuitConfirm && (
          <div 
            data-testid="quit-confirm-dialog"
            className="settings-quit-confirm-dialog"
          >
            <div className="settings-quit-confirm-dialog__icon" style={{ fontSize: '2.2rem', marginBottom: '8px' }}>⚠️</div>
            <h3 style={{ margin: '0 0 8px', color: '#ff6b6b' }}>
              {t('settings.quitConfirmTitle', { defaultValue: 'Quit Current Game?' })}
            </h3>
            <p style={{ color: '#ccc', fontSize: '0.88rem', marginBottom: '16px', maxWidth: '320px', lineHeight: 1.4 }}>
              {t('settings.quitConfirmMsg', { defaultValue: 'Your game is saved. You can continue it from the title screen.' })}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                className="action-panel__btn"
                data-testid="btn-confirm-quit"
                onClick={() => {
                  setShowQuitConfirm(false);
                  onClose();
                  onQuitGame?.();
                }}
                style={{
                  backgroundColor: '#dc2626',
                  borderColor: '#ef4444',
                  color: '#fff',
                  padding: '8px 18px',
                  fontWeight: 'bold'
                }}
              >
                {t('settings.confirmQuit', { defaultValue: 'Yes, Quit' })}
              </button>
              <button
                className="action-panel__btn"
                data-testid="btn-cancel-quit"
                onClick={() => setShowQuitConfirm(false)}
                style={{ padding: '8px 18px' }}
              >
                {t('settings.cancel', { defaultValue: 'Cancel' })}
              </button>
            </div>
          </div>
        )}
      </div>

      {isDebugModalOpen && campaign && (
        <Suspense fallback={null}>
        <DebugEventsModal
          gameState={gameState}
          onAction={onAction}
          campaign={campaign}
          onClose={() => setIsDebugModalOpen(false)}
        />
        </Suspense>
      )}
    </>
  );
}
