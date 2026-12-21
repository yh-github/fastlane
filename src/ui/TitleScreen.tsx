import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getAvailableCampaigns, loadAvailableCampaigns, type CampaignInfo } from '../engine/dataLoader';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { APP_VERSION_STAMP } from '../pwa/buildInfo';
import { RulesScreen, type TabType } from './RulesScreen';

interface TitleScreenProps {
  onStartGame: (campaignId: string) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStartGame }) => {
  const { t, i18n } = useTranslation();
  const { canInstall, isInstalling, triggerInstall } = usePwaInstall();
  const [campaigns, setCampaigns] = useState<CampaignInfo[]>(getAvailableCampaigns());
  const defaultCampaign = campaigns.find(c => c.id === 'qol_improved') || campaigns[0];
  const [selectedCampaignId, setSelectedCampaignId] = useState(defaultCampaign.id);
  const [showRules, setShowRules] = useState(false);
  const [rulesInitialTab, setRulesInitialTab] = useState<TabType>('all-diffs');
  const [rulesInitialDiffMode, setRulesInitialDiffMode] = useState<boolean>(true);

  useEffect(() => {
    loadAvailableCampaigns().then(setCampaigns);
  }, []);

  const selectedCampaign = campaigns.find(c => c.id === selectedCampaignId) || campaigns[0];

  if (showRules) {
    return (
      <RulesScreen 
        onClose={() => setShowRules(false)} 
        initialTab={rulesInitialTab}
        initialDiffMode={rulesInitialDiffMode}
      />
    );
  }

  return (
    <div className="fullscreen-overlay">
      <div style={{ position: 'absolute', top: 20, right: 20 }}>
        <select 
          value={i18n.language} 
          onChange={(e) => i18n.changeLanguage(e.target.value)}
          style={{ padding: '5px', fontSize: '16px' }}
        >
          <option value="en">English</option>
          <option value="he">עברית</option>
        </select>
      </div>
      <h1 className="title-screen__logo">Fast Lane</h1>
      <h2 className="title-screen__subtitle">{t('titleScreen.subtitle')}</h2>
      
      <div style={{ marginBottom: '20px' }}>
        <select 
          value={selectedCampaignId} 
          onChange={(e) => setSelectedCampaignId(e.target.value)}
          style={{ padding: '10px', fontSize: '16px', borderRadius: '4px', background: '#333', color: 'white', border: '2px solid white', width: '300px' }}
        >
          {campaigns.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <div style={{ marginBottom: '30px', maxWidth: '600px', textAlign: 'center', minHeight: '60px' }}>
        <p style={{ fontSize: '18px', color: '#ccc', fontStyle: 'italic' }}>
          {selectedCampaign.description}
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', alignItems: 'center' }}>
        <button className="title-screen__btn" onClick={() => onStartGame(selectedCampaignId)}>
          {t('titleScreen.startGame')}
        </button>
        <button 
          className="title-screen__btn" 
          onClick={() => { setRulesInitialTab('all-diffs'); setRulesInitialDiffMode(true); setShowRules(true); }} 
          style={{ background: '#2563eb', fontSize: '1.15rem', padding: '0.75rem 1.5rem', marginTop: '0' }}
          data-testid="btn-view-diffs"
        >
          View Version Differences
        </button>
        {canInstall && (
          <button
            type="button"
            className="title-screen__btn"
            aria-disabled={isInstalling ? 'true' : undefined}
            onClick={() => { void triggerInstall(); }}
            style={{ background: '#059669', fontSize: '1.05rem', padding: '0.65rem 1.4rem', marginTop: '0' }}
            data-testid="btn-install-pwa"
          >
            {t('titleScreen.installApp', 'Install App')}
          </button>
        )}
      </div>
      <div
        data-testid="app-build-stamp"
        style={{
          position: 'absolute',
          bottom: '10px',
          right: '14px',
          fontSize: '0.72rem',
          color: 'rgba(255, 255, 255, 0.45)',
          fontFamily: 'monospace',
          pointerEvents: 'none',
        }}
      >
        Build: {APP_VERSION_STAMP}
      </div>
    </div>
  );
};
