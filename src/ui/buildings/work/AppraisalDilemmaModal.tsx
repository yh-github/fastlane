import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { AppraisalDilemmaState, PlayerState } from '../../../engine/gameState';
import type { CampaignBundle } from '../../../engine/dataLoader';
import { calcUsedSpace, calcHousingSpaceCap } from '../../../engine/statMath';
import { translateEngineText } from '../../../locales/engineText';
import { CardView } from '../../CardView';
import { scopedTranslate } from '../../scopedTranslate';
import { CarouselConfirmBar, CarouselTabs } from './DilemmaCarousel';
import { describeOption } from './dilemmaOption';

interface AppraisalDilemmaModalProps {
  dilemma: AppraisalDilemmaState;
  onSelectOption: (index: number) => void;
  onRedraw?: () => void;
  player?: PlayerState;
  campaign?: CampaignBundle;
  compact?: boolean;
  armDelayMs?: number;
}

/** Space an item from a dilemma needs at home. */
const ITEM_SPACE = 2;
const FULL_LAYOUT_MIN_HEIGHT = 680;
const PHONE_WIDTH = 540;

/** The texts of each kind of dilemma; an appraisal is the default. */
const DILEMMA_KINDS: Record<string, { id: string; icons: string; title: string; subtitle: string }> = {
  work_initiative: {
    id: 'initiative', icons: '🌟 👔 👌', title: 'Workplace Initiative',
    subtitle: 'Select an opportunity to advance your career:'
  },
  park_encounter: {
    id: 'park', icons: '🌳 🍃 ☀️', title: 'Park Encounter',
    subtitle: 'Choose how to spend your time in the park:'
  },
  arcade_encounter: {
    id: 'arcade', icons: '🕹️ 👾 ⚡', title: 'Pirate Arcade Corner',
    subtitle: 'Pick a cabinet to finish your session:'
  },
};

/** False for a moment after each new dilemma, so a stray click cannot choose. */
function useArmed(dilemma: AppraisalDilemmaState, delayMs: number): boolean {
  const [isArmed, setIsArmed] = useState(delayMs <= 0);
  useEffect(() => {
    setIsArmed(delayMs <= 0);
    if (delayMs <= 0) return;
    const timer = setTimeout(() => setIsArmed(true), delayMs);
    return () => clearTimeout(timer);
  }, [dilemma, delayMs]);
  return isArmed;
}

function useWindowSize() {
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  useEffect(() => {
    const update = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return size;
}

export function AppraisalDilemmaModal({
  dilemma,
  onSelectOption,
  onRedraw,
  player,
  campaign,
  compact = false,
  armDelayMs = (typeof process !== 'undefined' && process.env.NODE_ENV === 'test') ? 0 : 500
}: AppraisalDilemmaModalProps) {
  const { t } = useTranslation();
  const isArmed = useArmed(dilemma, armDelayMs);
  const screen = useWindowSize();
  const [selected, setSelected] = useState(0);
  useEffect(() => setSelected(0), [dilemma]);
  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const { options } = dilemma;
  const count = options.length;
  const fitsFullCards = screen.width >= count * 165 + (count - 1) * 12 + 64 && screen.height >= FULL_LAYOUT_MIN_HEIGHT;
  const isCompact = compact || !fitsFullCards;
  const fitsSideBySide = screen.width >= PHONE_WIDTH && screen.width >= count * 170 + (count - 1) * 8 + 48;
  const isCarousel = count >= 2 && !fitsSideBySide;

  const hasSpace = !player || !campaign
    || calcUsedSpace(player, campaign, true) + ITEM_SPACE <= calcHousingSpaceCap(player, campaign);
  const details = options.map(option => describeOption(option, hasSpace, t));

  const kind = DILEMMA_KINDS[dilemma.gameType ?? ''];
  const isInitiative = kind?.id === 'initiative';
  const isPenalty = count === 1 && [options[0].cashAmount, options[0].mentalAmount, options[0].physicalAmount].some(amount => (amount ?? 0) < 0);
  const title = (dilemma.title && translateEngineText(t, dilemma.title)) || (kind
    ? t(`appraisalDilemma.${kind.id}Title`, { defaultValue: kind.title })
    : t('appraisalDilemma.title', { defaultValue: 'Appraisal Dilemma' }));
  const say = scopedTranslate(t, 'appraisalDilemma');
  const singleCardLabel = isPenalty ? say('acknowledge', 'Acknowledge') : say('continue', 'Continue');

  /** Until the dialog is armed it ignores the player. */
  const whenArmed = <Args extends unknown[]>(action: (...args: Args) => void) => (...args: Args) => {
    if (isArmed) action(...args);
  };
  const choose = whenArmed(onSelectOption);
  const showOption = whenArmed((index: number) => {
    setSelected(index);
    cardRefs.current[index]?.scrollIntoView?.({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  });
  const clickCard = whenArmed((index: number) => {
    if (isCarousel) {
      showOption(index);
    } else {
      setSelected(index);
      onSelectOption(index);
    }
  });
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') showOption(Math.max(0, selected - 1));
    else if (e.key === 'ArrowRight') showOption(Math.min(count - 1, selected + 1));
    else if (e.key === 'Enter') choose(selected);
  };

  // Inside the game's viewport the HUD stays visible and usable around the dialog.
  const portalTarget = document.querySelector('.game-viewport') || document.body;
  const isInViewport = portalTarget !== document.body;
  const width = count === 1 ? 'min(420px, 96vw)'
    : isCarousel ? 'min(580px, 96vw)'
      : isCompact ? 'min(780px, 96vw)' : '720px';

  return createPortal(
    <div
      className={`building-modal-overlay appraisal-dilemma-overlay ${!isArmed ? 'appraisal-dilemma-overlay--arming' : ''}`}
      data-testid="appraisal-dilemma-modal"
      data-armed={isArmed}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: isInViewport ? 'absolute' : 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        // See-through, so the player keeps sight of the HUD and the board
        backgroundColor: 'rgba(5, 10, 20, 0.45)',
        backdropFilter: 'blur(3px)',
        zIndex: 60, // Above building-modal (50), below HUD (100) and Status modal (75)
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: isCompact ? '8px' : '16px',
        boxSizing: 'border-box'
      }}
    >
      <div
        className="building-modal-content"
        data-testid="appraisal-dilemma-content"
        data-armed={isArmed}
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'linear-gradient(145deg, #1e293b, #0f172a)',
          padding: isCompact ? '12px 14px' : '20px 22px',
          borderRadius: isCompact ? '10px' : '12px',
          width,
          maxWidth: '96%',
          maxHeight: isInViewport ? 'min(96%, 620px)' : 'min(92vh, 620px)',
          overflowY: 'auto',
          color: '#fff',
          border: '2px solid #eab308',
          boxShadow: '0 0 25px rgba(234, 179, 8, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          animation: 'popIn 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards'
        }}
      >
        <DilemmaHeader
          title={title}
          icons={kind?.id === 'arcade' && isPenalty ? '👾 💥 ⚠️' : kind?.icons ?? '🔍 ⚖️ 🏷️'}
          subtitle={<DilemmaSubtitle dilemma={dilemma} jobId={player?.currentJobId} isCompact={isCompact} />}
          isCompact={isCompact}
        />

        {isCarousel && <CarouselTabs options={details} selected={selected} isArmed={isArmed} onSelect={showOption} />}

        <div
          data-testid="appraisal-cards-container"
          className={isCarousel ? 'appraisal-cards-carousel' : 'appraisal-cards-grid'}
          style={{
            ...(!isCarousel ? {
              display: 'grid',
              gridTemplateColumns: count === 1 ? 'minmax(0, 300px)' : `repeat(${count}, minmax(0, 1fr))`,
              justifyContent: count === 1 ? 'center' : undefined,
              justifyItems: count === 1 ? 'center' : undefined,
              gap: isCompact ? '8px' : '12px',
              marginBottom: isCompact ? '6px' : '12px',
              alignItems: 'stretch'
            } : {}),
            pointerEvents: isArmed ? 'auto' : 'none'
          }}
        >
          {options.map((option, index) => (
            <CardView
              key={index}
              ref={(el) => { cardRefs.current[index] = el; }}
              testId={`appraisal-option-${index}`}
              actionTarget={`appraisal-choice-${index}`}
              className={`appraisal-card ${isCompact ? 'appraisal-card--compact' : ''}`}
              compact={isCompact}
              isSelected={selected === index}
              onSelect={() => clickCard(index)}
              onConfirm={() => choose(index)}
              borderColor={details[index].borderColor}
              icon={details[index].icon}
              title={translateEngineText(t, option.title || '') || t(`appraisalDilemma.option_${option.type}.title`, { defaultValue: option.title })}
              description={translateEngineText(t, option.description || '') || t(`appraisalDilemma.option_${option.type}.desc`, { defaultValue: option.description })}
              warning={details[index].warning}
              outcome={details[index].outcome || details[index].rewardText}
              outcomeLabel={!kind ? say('reward', 'Reward') : isInitiative ? say('modifiers', 'Modifiers') : say('effects', 'Effects')}
              helpText={details[index].helpText}
              helpBtnTestId={`card-help-btn-${index}`}
              helpPanelTestId={`card-help-panel-${index}`}
              selectLabel={count === 1 ? singleCardLabel : undefined}
              confirmLabel={count === 1 ? singleCardLabel : undefined}
            />
          ))}
        </div>

        {isInitiative && onRedraw && !dilemma.hasRedrawn && (
          <RedrawButton player={player} isArmed={isArmed} onRedraw={whenArmed(onRedraw)} />
        )}

        {isCarousel && (
          <CarouselConfirmBar
            title={translateEngineText(t, (options[selected] ?? options[0]).title)}
            details={details[selected] ?? details[0]}
            isArmed={isArmed}
            onConfirm={() => choose(selected)}
          />
        )}
      </div>
    </div>,
    portalTarget
  );
}

function DilemmaSubtitle({ dilemma, jobId, isCompact }: { dilemma: AppraisalDilemmaState; jobId?: string | null; isCompact: boolean }) {
  const { t } = useTranslation();
  const kind = DILEMMA_KINDS[dilemma.gameType ?? ''];
  const [jobTitle, tierNote] = dilemma.subtitle?.split(' — ') ?? [];
  if (tierNote) {
    const job = jobId ? t(`job.${jobId}`, { defaultValue: jobTitle }) : jobTitle;
    return <>{job} — {translateEngineText(t, tierNote)}</>;
  }
  if (kind && !dilemma.subtitle) return <>{t(`appraisalDilemma.${kind.id}Subtitle`, { defaultValue: kind.subtitle })}</>;
  if (dilemma.subtitle && (kind || !dilemma.itemTitle)) return <>{translateEngineText(t, dilemma.subtitle)}</>;
  return (
    <>
      {t('appraisalDilemma.subtitle', { defaultValue: 'A customer brought in:' })}{' '}
      <strong style={{ color: isCompact ? '#fef08a' : '#e2e8f0' }}>{translateEngineText(t, dilemma.itemTitle ?? '')}</strong>
    </>
  );
}

function DilemmaHeader({ title, icons, subtitle, isCompact }: { title: string; icons: string; subtitle: ReactNode; isCompact: boolean }) {
  if (isCompact) {
    return (
      <div style={{ textAlign: 'center', marginBottom: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
          <span style={{ fontSize: '1.25rem' }}>{icons}</span>
          <h3 style={{ margin: 0, color: '#facc15', fontSize: '1.1rem', fontWeight: 'bold' }}>{title}</h3>
        </div>
        <div style={{ fontSize: '0.82rem', color: '#94a3b8', margin: '2px 0 0 0' }}>{subtitle}</div>
      </div>
    );
  }
  return (
    <div style={{ textAlign: 'center', marginBottom: '14px' }}>
      <div style={{ fontSize: '2.0rem', marginBottom: '2px' }}>{icons}</div>
      <h2 style={{ margin: '0 0 4px 0', color: '#facc15', fontSize: '1.35rem' }}>{title}</h2>
      <div style={{ fontSize: '0.92rem', color: '#94a3b8' }}>{subtitle}</div>
    </div>
  );
}

/** Swaps the initiative cards for new ones, for an hour and some mental energy. */
function RedrawButton({ player, isArmed, onRedraw }: { player?: PlayerState; isArmed: boolean; onRedraw: () => void }) {
  const { t } = useTranslation();
  const canAfford = (player?.hoursRemaining ?? 0) >= 1 && (player?.mentalCondition ?? 50) >= 2;
  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginTop: '6px', marginBottom: '6px' }}>
      <button
        type="button"
        data-testid="btn-redraw-initiative"
        disabled={!isArmed || !canAfford}
        onClick={onRedraw}
        style={{
          background: canAfford ? 'rgba(56, 189, 248, 0.15)' : 'rgba(255, 255, 255, 0.05)',
          border: canAfford ? '1px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.15)',
          color: canAfford ? '#38bdf8' : '#64748b',
          fontSize: '0.78rem',
          fontWeight: 'bold',
          padding: '6px 14px',
          borderRadius: '6px',
          cursor: (isArmed && canAfford) ? 'pointer' : 'not-allowed',
          transition: 'all 0.15s ease',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          opacity: isArmed ? 1 : 0.65,
          pointerEvents: isArmed ? 'auto' : 'none'
        }}
      >
        <span>🔄</span>
        <span>{t('appraisalDilemma.redrawButton', { defaultValue: 'Brainstorm Alternatives (⏳ 1 hr, -1.0 🧠)' })}</span>
      </button>
    </div>
  );
}
