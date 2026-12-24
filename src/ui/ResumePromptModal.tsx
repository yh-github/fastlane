import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import type { AutoSaveData } from '../utils/saveManager';
import { getCampaignDisplayName } from '../utils/saveManager';
import { formatApproxHoursLeft } from '../engine/math/formatters';

export interface ResumePromptModalProps {
  savedGame: AutoSaveData;
  onResume: () => void;
  onStartNew: () => void;
  onDiscard?: () => void;
  onClose: () => void;
  /** The game comes from a file and not from this browser. */
  isImport?: boolean;
  /** Continuing an imported game overwrites one that is in progress. */
  replacesSave?: boolean;
}

export const ResumePromptModal: React.FC<ResumePromptModalProps> = ({
  savedGame,
  onResume,
  onStartNew,
  onDiscard,
  onClose,
  isImport = false,
  replacesSave = false,
}) => {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDivElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    continueRef.current?.focus({ preventScroll: true });
  }, []);

  const keepFocusInside = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const buttons = [...(dialogRef.current?.querySelectorAll('button') ?? [])];
    const edge = e.shiftKey ? buttons[0] : buttons[buttons.length - 1];
    if (document.activeElement !== edge) return;
    e.preventDefault();
    (e.shiftKey ? buttons[buttons.length - 1] : buttons[0]).focus();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  const playerIndex = savedGame.activePlayerIndex ?? 0;
  const activePlayer = savedGame.gameState.players[playerIndex] || savedGame.gameState.players[0];
  const campaignName = getCampaignDisplayName(savedGame.campaignId);

  const formattedTime = savedGame.timestamp
    ? new Date(savedGame.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';
  const formattedDate = savedGame.timestamp
    ? new Date(savedGame.timestamp).toLocaleDateString()
    : '';

  const labelled = (label: string, value: React.ReactNode, modifier: string) => (
    <div className={`resume-prompt__row resume-prompt__row--${modifier}`}>
      <span>{label}:</span>
      <strong>{value}</strong>
    </div>
  );

  return createPortal(
    <div
      className="fullscreen-overlay settings-modal-overlay resume-prompt-overlay"
      data-testid="resume-prompt-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="resume-prompt-modal"
        data-testid="resume-prompt-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resume-prompt-title"
        onKeyDown={keepFocusInside}
      >
        <button
          type="button"
          className="building-modal__close resume-prompt__close"
          data-testid="btn-resume-close"
          onClick={onClose}
          aria-label={t('settings.close', { defaultValue: 'Close' })}
        >
          ×
        </button>

        <div className="resume-prompt__summary">
          <h2 id="resume-prompt-title">
            💾 {isImport
              ? t('autoSave.importTitle', { defaultValue: 'Continue the Imported Game?' })
              : t('autoSave.resumeTitle', { defaultValue: 'Continue Where You Left Off?' })}
          </h2>
          <p className="resume-prompt__message">
            {!isImport
              ? t('autoSave.resumeMessage', { defaultValue: 'A saved game in progress was found.' })
              : replacesSave
                ? t('autoSave.importReplaces', { defaultValue: 'It will replace the game you have in progress.' })
                : null}
          </p>
          <div className="resume-prompt__card" data-testid="resume-save-card">
            {labelled(t('autoSave.campaign', { defaultValue: 'Campaign' }), campaignName, 'campaign')}
            {labelled(t('autoSave.player', { defaultValue: 'Player' }), activePlayer?.name || 'Player 1', 'player')}
            {labelled(
              t('autoSave.turn', { turn: savedGame.gameState.turn, defaultValue: `Week ${savedGame.gameState.turn}` }),
              <>${activePlayer ? Math.round(activePlayer.money) : 0} • {formatApproxHoursLeft(activePlayer ? activePlayer.hoursRemaining : 0)}</>,
              'progress'
            )}
            {savedGame.timestamp && labelled(
              t('autoSave.savedAt', { defaultValue: 'Saved' }),
              `${formattedDate} ${formattedTime}`,
              'date'
            )}
          </div>
        </div>

        <div className="resume-prompt__actions">
          <button
            ref={continueRef}
            type="button"
            className="title-screen__btn title-screen__btn--continue"
            data-testid="btn-resume-continue"
            onClick={onResume}
          >
            ▶ {t('autoSave.continueGame', { defaultValue: 'Continue Game' })}
          </button>
          <button
            type="button"
            className="title-screen__btn resume-prompt__start-new"
            data-testid="btn-resume-start-new"
            onClick={onStartNew}
          >
            {isImport
              ? t('settings.cancel', { defaultValue: 'Cancel' })
              : t('autoSave.startNewGame', { defaultValue: 'Start New Game' })}
          </button>
          {onDiscard && (
            <button
              type="button"
              className="resume-prompt__discard"
              data-testid="btn-resume-discard"
              onClick={onDiscard}
            >
              {t('autoSave.discardSave', { defaultValue: 'Discard Save' })}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
