import { useTranslation } from 'react-i18next';
import type { CampaignBundle } from '../../engine/dataLoader';
import type { GameRules, PlayerState } from '../../engine/gameState';
import { calcEffectiveRobberyChance } from '../../engine/statMath';

interface BurglaryDetailsModalProps {
  player: PlayerState;
  campaign: CampaignBundle;
  rules: GameRules;
  turn: number;
  onClose: () => void;
}

export function BurglaryDetailsModal({ player, campaign, rules, turn, onClose }: BurglaryDetailsModalProps) {
  const { t } = useTranslation();

  const robberyRate = (calcEffectiveRobberyChance(player, rules, turn, campaign) * 100).toFixed(1);
  const willyStartWeek = campaign?.config?.eventRules?.willyRobberyStartWeek ?? 4;
  const isInactive = turn < willyStartWeek;
  const isProtectedHousing = player.currentHousingId === 'security' || player.currentHousingId === 'security_apartments' || player.currentHousingId === 'penthouse';

  let meanHome = 0;
  if (rules?.useHomeTimeRobbery) {
    const history = [...(player.homeTimeHistory || []), player.homeTimeThisTurn || 0];
    meanHome = history.length > 0 ? (history.reduce((a, b) => a + b, 0) / history.length) : 0;
  }

  return (
    <div
      data-testid="home-breakin-details-modal"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        zIndex: 100,
        borderRadius: '12px',
        backdropFilter: 'blur(3px)'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        style={{
          background: 'linear-gradient(145deg, #09152b 0%, #112240 100%)',
          border: '2px solid var(--accent-cyan, #00e5ff)',
          boxShadow: '0 16px 36px rgba(0, 0, 0, 0.85), 0 0 24px rgba(0, 229, 255, 0.25)',
          borderRadius: '14px',
          padding: '20px 22px',
          maxWidth: '380px',
          width: '92%',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          position: 'relative'
        }}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '10px',
            right: '12px',
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            fontSize: '18px',
            cursor: 'pointer',
            padding: '4px 8px',
            lineHeight: 1
          }}
          aria-label={t('buildingModal.close', { defaultValue: 'Close' })}
        >
          ✕
        </button>

        <div style={{ fontSize: '2rem', marginBottom: '6px' }}>🔓</div>
        <h3 style={{ margin: '0 0 10px', color: 'var(--accent-cyan, #00e5ff)', fontSize: '1.2rem', fontWeight: 800 }}>
          {t('buildingModal.breakInTitle', { defaultValue: 'Burglary Risk Details' })}
        </h3>
        <p style={{ color: '#e2e8f0', fontSize: '0.86rem', marginBottom: '14px', maxWidth: '340px', lineHeight: 1.45 }}>
          {isProtectedHousing
            ? t('buildingModal.breakInFluffSecure', { defaultValue: 'Security apartments and Penthouses have building security and are immune to Wild Willy burglaries.' })
            : t('buildingModal.breakInFluffLowCost', { defaultValue: 'Low-Cost Housing is your starting apartment. It is subject to Wild Willy burglaries.' })}
        </p>

        <div style={{
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '8px',
          padding: '12px 16px',
          marginBottom: '16px',
          maxWidth: '340px',
          width: '100%',
          fontSize: '0.85rem',
          textAlign: 'start',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '4px' }}>
            <span style={{ color: '#94a3b8' }}>{t('buildingModal.breakInCurrentRisk', { defaultValue: 'Current Risk' })}:</span>
            <span style={{ fontWeight: 'bold', color: isProtectedHousing || isInactive ? '#22c55e' : '#f59e0b' }}>
              {robberyRate}%
            </span>
          </div>

          {isProtectedHousing ? (
            <div style={{ color: '#22c55e', fontSize: '0.8rem' }}>
              🛡️ {t('buildingModal.breakInProtectedStatus', { defaultValue: 'Protected: No burglary risk in this residence.' })}
            </div>
          ) : isInactive ? (
            <div style={{ color: '#38bdf8', fontSize: '0.8rem' }}>
              ⏳ {t('buildingModal.breakInInactiveStatus', { week: willyStartWeek, defaultValue: `Inactive: Burglaries begin on Week ${willyStartWeek}.` })}
            </div>
          ) : rules?.useHomeTimeRobbery ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94a3b8' }}>{t('buildingModal.breakInAvgHomeTime', { hours: Math.round(meanHome), defaultValue: `Avg Home Time: ${Math.round(meanHome)}h/wk` })}</span>
              </div>
              <div style={{ color: '#94a3b8', fontSize: '0.78rem' }}>
                {t('buildingModal.breakInFormulaHome', { defaultValue: 'Formula: 1 / (11 + Mean Home Time)' })}
              </div>
              <div style={{ color: '#cbd5e1', fontSize: '0.78rem', fontStyle: 'italic', marginTop: '2px' }}>
                {t('buildingModal.breakInTip', { defaultValue: 'Spending more hours at home raises your mean home time and lowers your burglary risk.' })}
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94a3b8' }}>{t('buildingModal.breakInRelaxLevel', { level: player.relaxation ?? 0, defaultValue: `Relaxation: ${player.relaxation ?? 0}%` })}</span>
              </div>
              <div style={{ color: '#94a3b8', fontSize: '0.78rem' }}>
                {t('buildingModal.breakInFormulaRelax', { defaultValue: 'Formula: 1 / (Relaxation + 1)' })}
              </div>
              <div style={{ color: '#cbd5e1', fontSize: '0.78rem', fontStyle: 'italic', marginTop: '2px' }}>
                {t('buildingModal.breakInTipRelax', { defaultValue: 'Maintaining higher relaxation decreases your burglary vulnerability.' })}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          className="action-panel__btn"
          data-testid="btn-close-breakin-modal"
          onClick={onClose}
          style={{
            backgroundColor: 'var(--accent-cyan, #00e5ff)',
            color: '#000',
            padding: '6px 20px',
            fontWeight: 'bold',
            borderRadius: '6px',
            border: 'none',
            cursor: 'pointer'
          }}
        >
          {t('buildingModal.close', { defaultValue: 'Close' })}
        </button>
      </div>
    </div>
  );
}
