/**
 * Dashboard.tsx — Player stats HUD.
 *
 * Supports both modern Side HUD (default, with 2 columns & 3-state folding)
 * and classic Top HUD (desktop top-bar).
 */

import React from 'react';
import type { PlayerState } from '../engine/gameState';
import type { ViewState } from '../hooks/useDisplaySettings';
import { isAdvancedStatRules } from '../engine/rules';
import {
  formatHours,
  calcMaxDependability,
  calcMaxExperience
} from '../engine/statMath';
import { useTranslation } from 'react-i18next';
import type { CampaignBundle } from '../engine/dataLoader';
import { buildDashboardBadges } from './dashboardBadges';
import type { GoalFilter } from '../utils/logCategorizer';
import { HudAttributeInfoModal } from './HudAttributeInfoModal';

export type HudLayoutMode = 'auto' | 'side' | 'top';
export type HudFoldState = 'full' | 'compact' | 'minimized';

export interface DashboardProps {
  player: PlayerState | null;
  gameState: ViewState;
  turn: number;
  economicIndex?: number;
  economicReading?: number;
  economicTrend?: number;
  hoursPerTurn: number;
  campaign?: CampaignBundle;
  activeLogFilter?: GoalFilter | null;
  onSelectLogFilter?: (filter: GoalFilter | null) => void;
  onOpenAttributeCard?: (attributeId: string) => void;
  onOpenInventory: (section?: string) => void;
  onOpenGoals?: () => void;
  onOpenSettings: () => void;
  layout?: HudLayoutMode;
  foldState?: HudFoldState;
  onToggleFold?: (nextState: HudFoldState) => void;
}

interface AdvancedStatsStripProps {
  campaign?: CampaignBundle;
  gameState: ViewState;
  player: PlayerState;
  lifestyle: number;
  isMentalCritical: boolean;
  isMentalWarning: boolean;
  isPhysicalCritical: boolean;
  isPhysicalWarning: boolean;
  activeLogFilter?: GoalFilter | null;
  onFilterToggle: (filter: GoalFilter) => void;
  onOpenAttributeCard: (attributeId: string) => void;
  t: (key: string, options?: any) => string;
}

function AdvancedStatsStrip({
  campaign,
  gameState: _gameState,
  player,
  lifestyle,
  isMentalCritical,
  isMentalWarning,
  isPhysicalCritical,
  isPhysicalWarning,
  activeLogFilter,
  onFilterToggle: _onFilterToggle,
  onOpenAttributeCard,
  t,
}: AdvancedStatsStripProps) {
  if (!isAdvancedStatRules(campaign?.config.statRules)) return null;

  return (
    <div
      className="hud-advanced-stats"
      style={{
        display: 'flex',
        gap: '15px',
        flexWrap: 'wrap',
        padding: '5px 10px',
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        color: '#e2e8f0',
        borderRadius: '4px',
        fontSize: '0.9em',
        marginTop: '6px',
      }}
    >
      {!campaign?.config.winConditions?.some((w) => w.stat === 'lifestyle') && (
        <div
          title={`${t('stat.lifestyle', { defaultValue: 'Lifestyle' })}: ${Math.floor(lifestyle)} / ${player.goalAllotment.lifestyle || 100}`}
          style={{ cursor: 'pointer', opacity: activeLogFilter && activeLogFilter !== 'lifestyle' ? 0.6 : 1 }}
          onClick={() => onOpenAttributeCard('lifestyle')}
        >
          <strong>{t('stat.lifestyle')}:</strong> {Math.floor(lifestyle)}
        </div>
      )}
      <div
        title={`${t('stat.mentalCondition', { defaultValue: 'Mental Condition' })}: ${Math.floor(player.mentalCondition || 0)} / ${player.mentalConditionMax || 50}`}
        style={{
          cursor: 'pointer',
          opacity: activeLogFilter && activeLogFilter !== 'mental' ? 0.6 : 1,
          fontWeight: isMentalCritical ? 'bold' : 'normal',
          color: isMentalCritical ? '#e74c3c' : isMentalWarning ? '#e67e22' : 'inherit',
        }}
        onClick={() => onOpenAttributeCard('mental')}
      >
        <strong>{t('stat.mentalCondition')}:</strong>{' '}
        {Math.floor(player.mentalCondition || 0)}
      </div>
      <div
        title={`${t('stat.physicalCondition', { defaultValue: 'Physical Condition' })}: ${Math.floor(player.physicalCondition || 0)} / ${player.physicalConditionMax || 50}`}
        style={{
          cursor: 'pointer',
          opacity: activeLogFilter && activeLogFilter !== 'physical' ? 0.6 : 1,
          fontWeight: isPhysicalCritical ? 'bold' : 'normal',
          color: isPhysicalCritical ? '#e74c3c' : isPhysicalWarning ? '#e67e22' : 'inherit',
        }}
        onClick={() => onOpenAttributeCard('physical')}
      >
        <strong>{t('stat.physicalCondition')}:</strong>{' '}
        {Math.floor(player.physicalCondition || 0)}
      </div>
    </div>
  );
}

export function Dashboard({
  player,
  gameState,
  turn,
  economicIndex = 0,
  economicReading,
  economicTrend,
  hoursPerTurn,
  campaign,
  activeLogFilter,
  onSelectLogFilter,
  onOpenAttributeCard,
  onOpenInventory,
  onOpenGoals,
  onOpenSettings,
  layout = gameState?.rules?.hudLayout || 'top',
  foldState = 'full',
  onToggleFold
}: DashboardProps) {
  const { t } = useTranslation();
  const [isGoalsFolded, setIsGoalsFolded] = React.useState(true);
  const [localSelectedAttribute, setLocalSelectedAttribute] = React.useState<string | null>(null);

  if (!player) return <header className="dashboard">{t('dashboard.loading')}</header>;

  const handleOpenAttributeCard = (attrId: string) => {
    if (onOpenAttributeCard) {
      onOpenAttributeCard(attrId);
    } else {
      setLocalSelectedAttribute(attrId);
    }
  };

  const handleFilterToggle = (filter: GoalFilter) => {
    if (!onSelectLogFilter) return;
    if (activeLogFilter === filter) {
      onSelectLogFilter(null);
    } else {
      onSelectLogFilter(filter);
    }
  };

  const isLandscape = typeof window !== 'undefined' && window.innerWidth > window.innerHeight;
  const currentHudSetting = layout ?? gameState?.rules?.hudLayout ?? 'top';
  const effectiveLayout: 'side' | 'top' = currentHudSetting === 'auto'
    ? (isLandscape ? 'side' : 'top')
    : currentHudSetting;

  const readingVal = economicReading ?? gameState.economicReading ?? economicIndex;
  const trendVal = economicTrend ?? gameState.economicTrend ?? 0;
  const formattedReading = readingVal > 0 ? `+${readingVal}` : `${readingVal}`;
  const trendArrow = trendVal > 0 ? '↑' : trendVal < 0 ? '↓' : '→';
  const formattedTrend = `${trendVal > 0 ? `+${trendVal}` : `${trendVal}`} ${trendArrow}`;

  const currentJob = player.currentJobId ? campaign?.jobs?.find(j => j.id === player.currentJobId) : null;
  const jobReqDep = currentJob ? currentJob.requirements.dependability : 0;
  const jobReqExp = currentJob ? currentJob.requirements.experience : 0;
  const maxDep = calcMaxDependability(jobReqDep, player.degreeDepBoost || 0, player.depMaxBonus || 0);
  const maxExp = calcMaxExperience(jobReqExp, player.degreeExpBoost || 0, player.xpMaxBonus || 0);

  const {
    victoryBadge,
    goalBadges,
    careerAttributes,
    lifeBadges,
    careerBadges: _careerBadges,
    allBadges,
    stats
  } = buildDashboardBadges({
    player,
    rules: gameState.rules,
    gameState,
    campaign,
    turn,
    economicIndex,
    activeLogFilter,
    onFilterToggle: handleFilterToggle,
    onOpenAttributeCard: handleOpenAttributeCard,
    t,
  });

  const modalElement = localSelectedAttribute && player ? (
    <HudAttributeInfoModal
      attributeId={localSelectedAttribute}
      player={player}
      rules={gameState.rules}
      gameState={gameState}
      campaign={campaign}
      turn={turn}
      economicIndex={economicIndex}
      economicReading={economicReading}
      economicTrend={economicTrend}
      hoursPerTurn={hoursPerTurn}
      onClose={() => setLocalSelectedAttribute(null)}
      onOpenFilteredLog={(filter) => {
        setLocalSelectedAttribute(null);
        handleFilterToggle(filter);
      }}
    />
  ) : null;

  // ─────────────────────────────────────────────────────────────
  // 1. SIDE HUD (Modern Widescreen / Phone Landscape)
  // ─────────────────────────────────────────────────────────────
  if (effectiveLayout === 'side') {
    if (foldState === 'minimized') {
      return (
        <aside className="side-hud side-hud--minimized" data-testid="side-hud-minimized">
          <button
            className="side-hud__tab-btn"
            onClick={() => onToggleFold?.('compact')}
            title={t('dashboard.expandHUD', { defaultValue: 'Expand Stats' })}
            data-testid="side-hud-expand"
          >
            ▶ 📊
          </button>
        </aside>
      );
    }

    return (
      <>
      <aside className={`side-hud side-hud--${foldState}`} data-testid={`side-hud-${foldState}`}>
        {/* Folding Controls Bar */}
        <div className="side-hud__folding-header">
          {foldState === 'full' ? (
            <button
              className="side-hud__fold-btn"
              onClick={() => onToggleFold?.('compact')}
              title={t('dashboard.foldCareer', { defaultValue: 'Fold Career Column' })}
              data-testid="side-hud-fold"
            >
              ◀ {t('dashboard.fold', { defaultValue: 'Fold Career' })}
            </button>
          ) : (
            <div className="side-hud__fold-btn-group">
              <button
                className="side-hud__fold-btn"
                onClick={() => onToggleFold?.('minimized')}
                title={t('dashboard.minimize', { defaultValue: 'Minimize HUD' })}
                data-testid="side-hud-minimize"
              >
                ◀ {t('dashboard.hide', { defaultValue: 'Hide' })}
              </button>
              <button
                className="side-hud__fold-btn"
                onClick={() => onToggleFold?.('full')}
                title={t('dashboard.expandCareer', { defaultValue: 'Expand Career' })}
                data-testid="side-hud-expand-career"
              >
                ▶ {t('dashboard.career', { defaultValue: 'Career' })}
              </button>
            </div>
          )}
        </div>

        {/* Top Section: Player Card & Controls */}
        <div className="side-hud__player-card">
          <h2 className="side-hud__player-title">{player ? player.name : ''}</h2>
          {player?.isAi && <span className="ai-badge">{t('dashboard.aiBadge', { defaultValue: 'AI' })}</span>}
          {player?.inventory?.selectedClothes === 'none' && (
            <span 
              className="naked-badge" 
              role="button"
              tabIndex={0}
              onClick={() => onOpenInventory('clothes')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenInventory('clothes');
                }
              }}
              title={t('dashboard.nakedWarningTooltip', { defaultValue: 'Click to view clothes in Status' })}
              data-testid="naked-warning-badge"
            >
              ⚠️ {t('dashboard.naked', { defaultValue: 'NAKED' })}
            </span>
          )}
          {gameState.rules.helpfulUI && (
            <div 
              className="side-hud__economy"
              style={{ cursor: 'pointer' }}
              onClick={() => handleOpenAttributeCard('economy')}
              title={t('dashboard.economyTooltip', { defaultValue: 'Economic Reading: Price level relative to baseline (higher = higher prices).\nEconomic Trend: Momentum pushing prices up or down (-3 to +3).' })}
            >
              <span>
                {t('dashboard.economyCompact', { 
                  reading: formattedReading, 
                  trend: formattedTrend,
                  defaultValue: `Economy: ${formattedReading} | ${formattedTrend}`
                })}
              </span>
            </div>
          )}
        </div>

        <div className="side-hud__controls-card" style={{ marginBottom: '6px' }}>
          <button
            id="btn-inventory"
            onClick={() => onOpenInventory()}
            className="side-hud__btn side-hud__btn--status"
            title={t('dashboard.status', { defaultValue: 'Status' })}
            aria-label={t('dashboard.status', { defaultValue: 'Status' })}
          >
            📊
          </button>
          {onOpenGoals && gameState?.rules?.guiStyle === 'authentic' && (
            <button
              id="btn-goals"
              data-testid="btn-goals"
              onClick={onOpenGoals}
              className="side-hud__btn side-hud__btn--goals"
              title={t('dashboard.goals', { defaultValue: 'Goals' })}
              aria-label={t('dashboard.goals', { defaultValue: 'Goals' })}
            >
              🏆
            </button>
          )}
          <button
            id="btn-settings"
            onClick={onOpenSettings}
            className="side-hud__btn side-hud__btn--settings"
            title={t('dashboard.settings', { defaultValue: 'Settings' })}
            aria-label={t('dashboard.settings', { defaultValue: 'Settings' })}
          >
            ⚙️
          </button>
        </div>

        <div className="side-hud__columns">
          {/* Column 1 (Left) — Career attributes */}
          {foldState === 'full' && (
            <div className="side-hud__col side-hud__col--career" data-testid="side-hud-col-career">
              <div className="side-hud__badges-group">
                {careerAttributes.map((badge) => (
                  <StatBadge key={badge.id} {...badge} />
                ))}
              </div>
            </div>
          )}

          {/* Column 2 (Right) — Trophy (folds goals underneath), then Money & Life Stats */}
          <div className="side-hud__col side-hud__col--life" data-testid="side-hud-col-life">
            <div className="side-hud__badges-group">
              <StatBadge
                {...victoryBadge}
                value={
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    {victoryBadge.value}
                    <span 
                      style={{ fontSize: '0.65rem', opacity: 0.75, cursor: 'pointer' }}
                      data-testid="side-hud-goals-toggle"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsGoalsFolded(!isGoalsFolded);
                      }}
                    >
                      {isGoalsFolded ? '▸' : '▾'}
                    </span>
                  </span>
                }
                onClick={() => {
                  setIsGoalsFolded(!isGoalsFolded);
                  handleOpenAttributeCard('victory');
                }}
              />

              {!isGoalsFolded &&
                goalBadges.map((badge) => (
                  <StatBadge key={badge.id} {...badge} />
                ))}

              {lifeBadges.map((badge) => (
                <StatBadge key={badge.id} {...badge} />
              ))}
            </div>
          </div>
        </div>
      </aside>
      {modalElement}
    </>
  );
  }

  // ─────────────────────────────────────────────────────────────
  // 2. TOP HUD (Classic Desktop / Phone Portrait)
  // ─────────────────────────────────────────────────────────────
  return (
    <>
    <header className="dashboard">
      <div className="dashboard-top-row">
        <div className="dashboard-player-info">
          <h2>{player ? player.name : ''} - {t('dashboard.turn', { turn, defaultValue: `Week ${turn}` })}</h2>
          {player?.isAi && <span className="ai-badge">{t('dashboard.aiBadge', { defaultValue: 'AI' })}</span>}
          {player?.inventory?.selectedClothes === 'none' && (
            <span 
              className="naked-badge"
              role="button"
              tabIndex={0}
              onClick={() => onOpenInventory('clothes')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenInventory('clothes');
                }
              }}
              style={{ marginInlineStart: '8px' }}
              title={t('dashboard.nakedWarningTooltip', { defaultValue: 'Click to view clothes in Status' })}
              data-testid="naked-warning-badge"
            >
              ⚠️ {t('dashboard.naked', { defaultValue: 'NAKED' })}
            </span>
          )}
          {gameState.rules.helpfulUI && (
            <div 
              className="dashboard-stat economy"
              style={{ cursor: 'pointer' }}
              onClick={() => handleOpenAttributeCard('economy')}
              title={t('dashboard.economyTooltip', { defaultValue: 'Economic Reading: Price level relative to baseline (higher = higher prices).\nEconomic Trend: Momentum pushing prices up or down (-3 to +3).' })}
            >
              <span>
                {t('dashboard.economy', { 
                  reading: formattedReading, 
                  trend: formattedTrend,
                  index: formattedReading,
                  defaultValue: `Economy: Reading ${formattedReading} | Trend ${formattedTrend}`
                })}
              </span>
            </div>
          )}
        </div>
        <div 
          style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}
          onClick={() => handleOpenAttributeCard('time')}
          title={t('hudInfo.timeHover', { hours: formatHours(player.hoursRemaining), max: hoursPerTurn, defaultValue: `Hours: ${formatHours(player.hoursRemaining)} / ${hoursPerTurn} hrs` })}
          data-testid="hud-top-clock"
        >
          <div style={{
            width: '24px',
            height: '24px',
            borderRadius: '50%',
            background: `conic-gradient(#ff3333 0%, #ff3333 ${Math.max(0, (((hoursPerTurn - player.hoursRemaining) / hoursPerTurn) * 100) - 0.25)}%, white ${Math.min(100, (((hoursPerTurn - player.hoursRemaining) / hoursPerTurn) * 100) + 0.25)}% 100%)`,
            border: '2px solid #333',
            boxShadow: 'inset 0 0 4px rgba(0,0,0,0.4)',
            marginInlineEnd: '10px'
          }} />
          <div style={{ fontSize: '1.5em', fontWeight: 'bold', color: '#00e5ff', textShadow: '0 0 5px #00e5ff', whiteSpace: 'nowrap' }}>
            ⏳ {formatHours(player.hoursRemaining)} / {hoursPerTurn} {t('dashboard.hrs', { defaultValue: 'hrs' })} {t('dashboard.left', { defaultValue: 'left' })}
          </div>
        </div>
        <button 
          id="btn-inventory"
          onClick={() => onOpenInventory()}
          style={{
            padding: '8px 12px', marginInlineEnd: '10px',
            backgroundColor: '#f39c12', color: '#000', border: 'none', borderRadius: '4px',
            fontWeight: 'bold', cursor: 'pointer'
          }}
        >
          📊 {t('dashboard.status', { defaultValue: 'Status' })}
        </button>
        {onOpenGoals && gameState?.rules?.guiStyle === 'authentic' && (
          <button 
            id="btn-goals"
            data-testid="btn-goals"
            onClick={onOpenGoals}
            style={{
              padding: '8px 12px', marginInlineEnd: '10px',
              backgroundColor: '#27ae60', color: '#fff', border: 'none', borderRadius: '4px',
              fontWeight: 'bold', cursor: 'pointer'
            }}
          >
            🏆 {t('dashboard.goals', { defaultValue: 'Goals' })}
          </button>
        )}
        <button 
          id="btn-settings"
          onClick={onOpenSettings}
          style={{
            padding: '8px 12px', marginInlineEnd: '10px',
            backgroundColor: '#444', color: '#fff', border: '1px solid var(--accent-cyan)', borderRadius: '4px',
            fontWeight: 'bold', cursor: 'pointer'
          }}
          title={t('dashboard.settings', { defaultValue: 'Settings' })}
        >
          ⚙️
        </button>
      </div>

      <AdvancedStatsStrip
        campaign={campaign}
        gameState={gameState}
        player={player}
        lifestyle={stats.lifestyle}
        isMentalCritical={stats.isMentalCritical}
        isMentalWarning={stats.isMentalWarning}
        isPhysicalCritical={stats.isPhysicalCritical}
        isPhysicalWarning={stats.isPhysicalWarning}
        activeLogFilter={activeLogFilter}
        onFilterToggle={handleFilterToggle}
        onOpenAttributeCard={handleOpenAttributeCard}
        t={t}
      />

      {(gameState.rules as any).showDetailedStats && !isAdvancedStatRules(campaign?.config.statRules) && (
        <div className="hud-advanced-stats" style={{ display: 'flex', gap: '15px', padding: '5px 10px', backgroundColor: 'rgba(0, 0, 0, 0.4)', color: '#e2e8f0', borderRadius: '4px', fontSize: '0.9em', marginTop: '10px' }}>
          <div 
            title={`${t('stat.dependability', { defaultValue: 'Dependability' })}: ${Math.floor(player.dependability)} / ${maxDep}`}
            style={{ cursor: 'pointer' }}
            onClick={() => handleOpenAttributeCard('dependability')}
          >
            <strong>{t('stat.dependability')}:</strong> {Math.floor(player.dependability)}
          </div>
          <div 
            title={`${t('stat.experience', { defaultValue: 'Experience' })}: ${Math.floor(player.experience)} / ${maxExp}`}
            style={{ cursor: 'pointer' }}
            onClick={() => handleOpenAttributeCard('experience')}
          >
            <strong>{t('stat.experience')}:</strong> {Math.floor(player.experience)}
          </div>
          {(gameState.rules as any).useRelaxationStat && (
            <div 
              title={`${t('stat.relaxation', { defaultValue: 'Relaxation' })}: ${Math.floor(player.relaxation || 0)} / ${player.relaxationMax ?? 50}`}
              style={{ cursor: 'pointer' }}
              onClick={() => handleOpenAttributeCard('relaxation')}
            >
              <strong>{t('stat.relaxation')}:</strong> {Math.floor(player.relaxation || 0)}
            </div>
          )}
        </div>
      )}

      <div className="dashboard__stats" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minHeight: '44px' }}>
        {allBadges.map((badge) => (
          <StatBadge key={badge.id} {...badge} />
        ))}
      </div>
    </header>
    {modalElement}
    </>
  );
}

interface StatBadgeProps {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  id?: string;
  danger?: boolean;
  warning?: boolean;
  badge?: string;
  isActive?: boolean;
  hoverText?: string;
  onClick?: () => void;
}

function StatBadge({ label, value, icon, id, danger, warning, badge, isActive, hoverText, onClick }: StatBadgeProps) {
  const activeStyle: React.CSSProperties = isActive ? {
    borderColor: '#00e5ff',
    boxShadow: '0 0 10px rgba(0, 229, 255, 0.7)',
    backgroundColor: 'rgba(0, 229, 255, 0.15)'
  } : {};

  const tooltipValue = hoverText || `${label}: ${typeof value === 'string' || typeof value === 'number' ? value : ''}`;

  return (
    <div
      className={`stat-badge ${isActive ? 'stat-badge--active' : ''}`}
      title={label}
      id={id}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      style={{
        cursor: onClick ? 'pointer' : 'default',
        transition: 'background-color 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
        userSelect: 'none',
        position: 'relative',
        boxSizing: 'border-box',
        ...activeStyle
      }}
    >
      <span className="stat-badge__icon">{icon}</span>
      <span 
        className="stat-badge__value" 
        title={tooltipValue}
        data-testid={id ? `${id}-value` : undefined}
        style={danger ? { color: '#ff3333', fontWeight: 'bold', textShadow: '0 0 8px rgba(255,51,51,0.6)' } : (warning ? { color: '#e67e22', fontWeight: 'bold', textShadow: '0 0 8px rgba(230,126,34,0.4)' } : {})}
      >
        {value}
      </span>
      <span 
        className="stat-badge__label" 
        style={danger ? { color: '#ff3333' } : (warning ? { color: '#e67e22' } : {})}
      >
        {label}
      </span>
      {badge && (
        <span style={{
          position: 'absolute',
          top: '-6px',
          right: '-6px',
          backgroundColor: '#e74c3c',
          color: '#fff',
          fontSize: '0.65em',
          padding: '1px 4px',
          borderRadius: '3px',
          fontWeight: 'bold',
          boxShadow: '0 0 4px rgba(0,0,0,0.5)'
        }}>
          {badge}
        </span>
      )}
    </div>
  );
}
