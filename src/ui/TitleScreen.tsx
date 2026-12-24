import React, { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { getAvailableCampaigns, loadAvailableCampaigns, type CampaignInfo } from '../engine/dataLoader';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { APP_VERSION_STAMP } from '../pwa/buildInfo';
import { readSaveFile, type AutoSaveData } from '../utils/saveManager';

const RulesScreen = lazy(() => import('./RulesScreen').then(m => ({ default: m.RulesScreen })));

interface TitleScreenProps {
  onStartGame: (campaignId: string) => void;
  /** Picked at first. Keeps the player's choice when coming back from the next screen. */
  initialCampaignId?: string | null;
  /** The game that can be continued, if there is one. */
  savedGame?: AutoSaveData | null;
  onContinue?: () => void;
  onImportSave?: (save: AutoSaveData) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStartGame, initialCampaignId, savedGame, onContinue, onImportSave }) => {
  const { t, i18n } = useTranslation();
  const { canInstall, isInstalling, triggerInstall } = usePwaInstall();
  const [campaigns, setCampaigns] = useState<CampaignInfo[]>(getAvailableCampaigns());
  const defaultCampaign = campaigns.find(c => c.id === (initialCampaignId ?? 'qol_improved')) || campaigns[0];
  const [selectedCampaignId, setSelectedCampaignId] = useState(defaultCampaign.id);
  const [showRules, setShowRules] = useState(false);
  const [importFailed, setImportFailed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadAvailableCampaigns().then(setCampaigns);
  }, []);

  const selectedCampaign = campaigns.find(c => c.id === selectedCampaignId) || campaigns[0];

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // Lets the same file be picked again
    if (!file) return;
    const save = await readSaveFile(file);
    setImportFailed(!save);
    if (save) onImportSave?.(save);
  };

  if (showRules) {
    return (
      <Suspense fallback={<div className="loading-screen">{t('app.loading', { defaultValue: 'Loading…' })}</div>}>
        <RulesScreen onClose={() => setShowRules(false)} initialTab="all-diffs" initialDiffMode />
      </Suspense>
    );
  }

  return (
    <div className="fullscreen-overlay title-screen">
      <div className="title-screen__topbar">
        <select
          className="title-screen__language"
          aria-label={t('titleScreen.language', { defaultValue: 'Language' })}
          value={i18n.language}
          onChange={(e) => i18n.changeLanguage(e.target.value)}
        >
          <option value="en">English</option>
          <option value="he">עברית</option>
        </select>
      </div>

      <div className="title-screen__content">
        <div className="title-screen__intro">
          <h1 className="title-screen__logo">Fast Lane</h1>
          <h2 className="title-screen__subtitle">{t('titleScreen.subtitle')}</h2>
          <select
            className="title-screen__campaign"
            data-testid="select-campaign"
            aria-label={t('titleScreen.version', { defaultValue: 'Game version' })}
            value={selectedCampaignId}
            onChange={(e) => setSelectedCampaignId(e.target.value)}
          >
            {campaigns.map(c => (
              <option key={c.id} value={c.id}>{t(`campaignInfo.${c.id}.name`, { defaultValue: c.name })}</option>
            ))}
          </select>
          <p className="title-screen__description">
            {t(`campaignInfo.${selectedCampaign.id}.description`, { defaultValue: selectedCampaign.description })}
          </p>
        </div>

        <div className="title-screen__actions">
          {savedGame && onContinue && (
            <button
              type="button"
              className="title-screen__btn title-screen__btn--continue"
              data-testid="btn-title-resume"
              onClick={onContinue}
            >
              ▶ {t('titleScreen.continueGame', { defaultValue: 'Continue Game' })}
              <span className="title-screen__btn-note">
                {t('autoSave.turn', { turn: savedGame.gameState.turn, defaultValue: `Week ${savedGame.gameState.turn}` })}
              </span>
            </button>
          )}
          <button type="button" className="title-screen__btn" onClick={() => onStartGame(selectedCampaignId)}>
            {t('titleScreen.startGame')}
          </button>
          <div className="title-screen__secondary">
            <button
              type="button"
              className="title-screen__link"
              onClick={() => setShowRules(true)}
              data-testid="btn-view-diffs"
            >
              {t('titleScreen.viewDifferences', { defaultValue: 'View Version Differences' })}
            </button>
            {onImportSave && (
              <>
                <button
                  type="button"
                  className="title-screen__link"
                  data-testid="btn-import-save"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {t('autoSave.importSave', { defaultValue: 'Import Save' })}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  data-testid="input-import-save"
                  onChange={(e) => { void handleImport(e); }}
                />
              </>
            )}
            {canInstall && (
              <button
                type="button"
                className="title-screen__link title-screen__link--install"
                aria-disabled={isInstalling ? 'true' : undefined}
                onClick={() => { void triggerInstall(); }}
                data-testid="btn-install-pwa"
              >
                {t('titleScreen.installApp', 'Install App')}
              </button>
            )}
          </div>
          {importFailed && (
            <p className="title-screen__error" role="alert" data-testid="import-save-error">
              {t('autoSave.importFailed', { defaultValue: 'This file is not a saved game that can be continued.' })}
            </p>
          )}
        </div>
      </div>

      <div className="title-screen__build" data-testid="app-build-stamp" dir="ltr">
        Build: {APP_VERSION_STAMP}
      </div>
    </div>
  );
};
