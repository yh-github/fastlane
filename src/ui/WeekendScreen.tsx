import { useState, useEffect, useRef } from 'react';
import type { PlayerState, StatModification } from '../engine/gameState';
import type { ViewRules } from '../hooks/useDisplaySettings';
import { useTranslation } from 'react-i18next';
import { WeekendCardView } from './WeekendCardView';
import { StatModifierPills } from './StatModifierPills';
import { translateWeekendText } from './weekendText';
import { WeekendBreakdownModal } from './WeekendBreakdownModal';
import { AuthenticWeekendScreen } from './authentic/AuthenticWeekendScreen';

interface WeekendScreenProps {
  player: PlayerState;
  turn: number;
  onStartWeek: () => void;
  onSelectCard?: (cardId: string) => void;
  rules?: ViewRules;
  armDelayMs?: number;
}

export function WeekendScreen(props: WeekendScreenProps) {
  if (props.rules?.guiStyle === 'authentic') {
    return <AuthenticWeekendScreen {...props} />;
  }
  return <GeneratedWeekendScreen {...props} />;
}

function GeneratedWeekendScreen({ player, turn, onStartWeek, onSelectCard, rules, armDelayMs }: WeekendScreenProps) {
  const { t } = useTranslation();
  const offeredCards = player.offeredWeekendCards || [];
  const isSelectionMode = offeredCards.length > 0 && !player.weekendResult;
  const [selectedCardId, setSelectedCardId] = useState<string>(offeredCards[0]?.id || '');
  const [showBreakdownModal, setShowBreakdownModal] = useState(false);

  const effectiveArmDelay = armDelayMs !== undefined
    ? armDelayMs
    : ((typeof process !== 'undefined' && process.env.NODE_ENV === 'test') ? 0 : 450);

  const [isArmed, setIsArmed] = useState<boolean>(() => effectiveArmDelay <= 0);

  useEffect(() => {
    if (effectiveArmDelay <= 0) {
      setIsArmed(true);
      return;
    }
    setIsArmed(false);
    const timer = setTimeout(() => setIsArmed(true), effectiveArmDelay);
    return () => clearTimeout(timer);
  }, [effectiveArmDelay]);

  const isHelpfulUI = rules?.helpfulUI ?? true;

  const rawModifications: StatModification[] = (() => {
    if (player.weekendResult?.modifications && player.weekendResult.modifications.length > 0) {
      return player.weekendResult.modifications;
    }
    if (!player.weekendResult) {
      return [];
    }
    const mods: StatModification[] = [];
    if (player.weekendResult.cost > 0) {
      mods.push({ stat: 'money', diff: -player.weekendResult.cost });
    }
    if (player.weekendResult.happinessBonus) {
      if (player.mentalCondition !== undefined) {
        mods.push({ stat: 'mental', diff: player.weekendResult.happinessBonus });
      } else {
        mods.push({ stat: 'happiness', diff: player.weekendResult.happinessBonus });
      }
    }
    return mods;
  })();

  // Dynamic screen dimensions detection for adaptive card layout
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  useEffect(() => {
    const handleResize = () => {
      setDimensions({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (isSelectionMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showBreakdownModal) {
        onStartWeek();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSelectionMode, showBreakdownModal, onStartWeek]);

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const scrollToCard = (cardId: string) => {
    setSelectedCardId(cardId);
    const el = cardRefs.current[cardId];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const count = offeredCards.length;
  // Cards in spacious form need ~270px width each + 20px gap, plus ~680px height
  const neededWidthForFull = count * 270 + (count - 1) * 20 + 48;
  const neededHeightForFull = 680;
  const canShowAllFull = dimensions.width >= neededWidthForFull && dimensions.height >= neededHeightForFull;
  const isCompact = !canShowAllFull;

  // Narrow screen / carousel check: when width is too small for compact cards side-by-side (width < count * 180 + 32, or mobile <= 640px)
  const neededWidthForCompactRow = count * 180 + (count - 1) * 12 + 32;
  const isCarouselMode = isCompact && (dimensions.width < neededWidthForCompactRow || dimensions.width < 640);

  // ───────────────────────────────────────────────────────────────────────────
  // CARD SELECTION MODE
  // ───────────────────────────────────────────────────────────────────────────
  if (isSelectionMode) {
    const handleConfirm = (cardId: string) => {
      if (!isArmed) return;
      if (onSelectCard) {
        onSelectCard(cardId);
      }
    };

    const selectedCard = offeredCards.find(c => c.id === selectedCardId);

    return (
      <div className={`weekend-screen weekend-screen--selection ${isCompact ? 'weekend-screen--compact' : ''}`} style={{
        position: 'absolute', top: 0, insetInlineStart: 0, width: '100%', height: '100%',
        backgroundColor: 'rgba(5, 8, 15, 0.95)', display: 'flex', flexDirection: 'column',
        alignItems: 'center', color: 'white', zIndex: 40, overflowY: 'auto',
        padding: isCompact ? '16px 12px' : '30px 16px',
        boxSizing: 'border-box'
      }}>
        <h1 style={{
          color: '#00e5ff',
          textShadow: '0 0 12px #00e5ff',
          margin: '0 0 4px',
          textAlign: 'center',
          fontSize: isCompact ? '1.3rem' : '1.8rem'
        }}>
          {t('weekendScreen.cardChoiceTitle', { defaultValue: 'Weekend Plans' })}
        </h1>
        <h2 style={{
          color: '#94a3b8',
          fontSize: isCompact ? '0.88rem' : '1.1rem',
          margin: isCompact ? '0 0 10px' : '0 0 20px',
          textAlign: 'center'
        }}>
          {t('weekendScreen.cardChoiceSubtitle', { defaultValue: 'Choose how {{name}} will spend the weekend before Week {{turn}} begins.', name: player.name, turn })}
        </h2>

        {/* Touch Carousel Quick Pill Selector (when in carousel mode) */}
        {isCarouselMode && (
          <div className="weekend-carousel-indicator" role="tablist" aria-label={t('weekendCard.quickSelect', { defaultValue: 'Weekend card quick select' })}>
            {offeredCards.map((card, idx) => {
              const isCardActive = selectedCardId === card.id;
              return (
                <button
                  key={card.id}
                  role="tab"
                  aria-selected={isCardActive}
                  className={`weekend-carousel-indicator__btn ${isCardActive ? 'weekend-carousel-indicator__btn--active' : ''}`}
                  onClick={() => scrollToCard(card.id)}
                >
                  <span>{card.icon}</span>
                  <span>{idx + 1}. {t(card.titleKey, { defaultValue: card.type === 'durable' ? 'Comfort' : card.type === 'ticket' ? 'Live' : 'Activity' })}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Responsive Card Spread / Carousel Container */}
        <div
          data-testid="weekend-cards-container"
          className={isCarouselMode ? "weekend-cards-carousel" : "weekend-cards-container"}
          style={!isCarouselMode ? {
            display: 'flex',
            flexWrap: 'wrap',
            gap: isCompact ? '12px' : '20px',
            justifyContent: 'center',
            alignItems: 'stretch',
            width: '100%',
            maxWidth: isCompact ? '900px' : '960px',
            margin: isCompact ? '4px 0 16px' : '10px 0 24px',
            padding: isCompact ? '4px 2px' : '10px 4px'
          } : undefined}
        >
          {offeredCards.map((card) => {
            const isSelected = selectedCardId === card.id;
            return (
              <WeekendCardView
                key={card.id}
                ref={(el) => { cardRefs.current[card.id] = el; }}
                card={card}
                isSelected={isSelected}
                onSelect={() => scrollToCard(card.id)}
                onConfirm={() => isSelected ? handleConfirm(card.id) : scrollToCard(card.id)}
                compact={isCompact}
              />
            );
          })}
        </div>

        {/* Sticky Mobile Friendly Confirm Bar */}
        {selectedCardId && (
          <div style={{
            position: 'sticky',
            bottom: isCompact ? '8px' : '16px',
            zIndex: 10,
            marginTop: 'auto',
            padding: isCompact ? '8px 16px' : '12px 24px',
            backgroundColor: 'rgba(15, 23, 42, 0.95)',
            backdropFilter: 'blur(8px)',
            borderRadius: isCompact ? '10px' : '12px',
            border: '1px solid rgba(0, 229, 255, 0.4)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.6)',
            display: 'flex',
            gap: isCompact ? '10px' : '16px',
            alignItems: 'center',
            maxWidth: '90%',
            boxSizing: 'border-box'
          }}>
            <span style={{ fontSize: isCompact ? '0.84rem' : '0.95rem', color: '#e2e8f0', lineHeight: 1.25 }}>
              {selectedCard
                ? t('weekendScreen.selectedCardPrompt', {
                    defaultValue: `Selected: {{name}}`,
                    name: t(selectedCard.titleKey, { defaultValue: selectedCard.type === 'durable' ? 'Home Comfort' : selectedCard.type === 'ticket' ? 'Live Entertainment' : 'Weekend Activity' })
                  })
                : t('weekendScreen.selectedPrompt', { defaultValue: 'Ready to commit your plans?' })}
            </span>
            <button
              data-testid="btn-lock-in-weekend"
              disabled={!isArmed}
              onClick={() => handleConfirm(selectedCardId)}
              style={{
                padding: isCompact ? '8px 18px' : '10px 24px',
                fontSize: isCompact ? '0.9rem' : '1rem',
                minHeight: isCompact ? '38px' : '42px',
                cursor: isArmed ? 'pointer' : 'not-allowed',
                backgroundColor: isArmed ? '#00e5ff' : '#475569',
                color: isArmed ? '#000' : '#cbd5e1',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 'bold',
                boxShadow: isArmed ? '0 0 10px #00e5ff' : 'none',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                opacity: isArmed ? 1 : 0.65,
                transition: 'all 0.15s ease',
                pointerEvents: isArmed ? 'auto' : 'none'
              }}
            >
              {isArmed
                ? t('weekendScreen.confirmSelection', { defaultValue: 'Lock In Weekend' })
                : t('appraisalDilemma.armingPrompt', { defaultValue: 'Reviewing...' })}
            </button>
          </div>
        )}
      </div>
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // SUMMARY / RESOLUTION MODE
  // ───────────────────────────────────────────────────────────────────────────
  return (
    <div className="weekend-screen weekend-screen--summary">
      <div className="weekend-summary-card-wrapper">
        <div className="weekend-player-summary" data-testid="weekend-summary-card">
          {/* Header bar: Title, Choice Badge, ? help button, and ✕ close button */}
          <div className="weekend-summary-card-header">
            <div className="weekend-summary-title-group">
              <h1 className="weekend-summary-title">{t('weekendScreen.title')}</h1>
              <span className="weekend-summary-divider" aria-hidden="true">•</span>
              <h2 className="weekend-summary-subtitle">{t('weekendScreen.summary', { turn, name: player.name })}</h2>
              {player.weekendResult?.chosenCard && (
                <div className="weekend-summary-choice-badge">
                  <span>{player.weekendResult.chosenCard.icon}</span>
                  <span>{t(player.weekendResult.chosenCard.titleKey, { defaultValue: 'Weekend Choice' })}</span>
                </div>
              )}
            </div>

            <div className="weekend-summary-header-actions">
              <button
                data-testid="weekend-breakdown-help-btn"
                onClick={() => setShowBreakdownModal(true)}
                className="weekend-help-btn"
                title={t('weekendScreen.helpTooltip', { defaultValue: 'How Weekends & Turns Work / Stat Breakdown' })}
                aria-label={t('weekendScreen.helpTooltip', { defaultValue: 'How Weekends & Turns Work / Stat Breakdown' })}
              >
                ?
              </button>
              <button
                data-testid="weekend-close-btn"
                onClick={onStartWeek}
                className="weekend-close-btn"
                title={t('weekendScreen.startWeek', { turn })}
                aria-label={t('weekendScreen.close', { defaultValue: 'Close' })}
              >
                &times;
              </button>
            </div>
          </div>

          {/* Card Body */}
          {player.weekendResult ? (
            <>
              <h4 className="weekend-summary-what-you-did">{t('weekendScreen.whatYouDid')}</h4>
              <p className="weekend-summary-fluff">
                "{player.weekendResult.chosenCard ? translateWeekendText(t, player.weekendResult.chosenCard) : (t(player.weekendResult.event.key, player.weekendResult.event.params as any) as string)}"
              </p>

              <div className="weekend-summary-pills-box">
                <StatModifierPills
                  modifications={rawModifications}
                  isHelpfulUI={isHelpfulUI}
                  align="center"
                  style={{ margin: '4px 0', padding: 0 }}
                />
              </div>

              {player.weekendResult.souvenir && (
                <div 
                  data-testid="weekend-souvenir-callout"
                  className="weekend-summary-souvenir"
                >
                  <span>🎁</span>
                  <span>{player.weekendResult.souvenir.icon}</span>
                  <span>{player.weekendResult.souvenir.name}</span>
                </div>
              )}
            </>
          ) : (
            <p className="weekend-summary-empty">
              {t('weekendScreen.nothingSpecial')}
            </p>
          )}

          {/* Card Footer Action Button */}
          <div className="weekend-summary-footer">
            <button 
              onClick={onStartWeek}
              className="weekend-summary-start-btn"
              data-testid="weekend-start-week-btn"
            >
              {t('weekendScreen.startWeek', { turn })}
            </button>
          </div>
        </div>
      </div>

      {showBreakdownModal && (
        <WeekendBreakdownModal
          weekendResult={player.weekendResult}
          isHelpfulUI={isHelpfulUI}
          onClose={() => setShowBreakdownModal(false)}
        />
      )}
    </div>
  );
}

