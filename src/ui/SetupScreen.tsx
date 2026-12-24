import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlayerConfig, GoalAllotment } from '../engine/gameState';
import type { WinCondition } from '../engine/rules';

const MAX_PLAYERS = 4;
const CHARACTERS = [0, 1, 2, 3, 4];

interface SetupScreenProps {
  winConditions: WinCondition[];
  onConfirm: (playersConfig: PlayerConfig[]) => void;
  onBack?: () => void;
  /** Shown above the start button, such as a warning that a saved game will be replaced. */
  notice?: React.ReactNode;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({ winConditions, onConfirm, onBack, notice }) => {
  const { t } = useTranslation();

  const generateDefaultGoals = useCallback(() => {
    const goals: GoalAllotment = {};
    winConditions.forEach(c => goals[c.stat] = 50);
    return goals;
  }, [winConditions]);

  const [players, setPlayers] = useState<PlayerConfig[]>([
    {
      name: t('setupScreen.playerNumber', { number: 1, defaultValue: 'Player 1' }),
      isAi: false,
      goals: generateDefaultGoals(),
      characterIndex: 0,
    }
  ]);
  /** Small screens show one player at a time, picked with the tabs. Large ones show everybody. */
  const [visiblePlayer, setVisiblePlayer] = useState(0);

  useEffect(() => {
    setPlayers(prev => prev.map(p => {
      const updatedGoals: GoalAllotment = { ...p.goals };
      let changed = false;
      winConditions.forEach(c => {
        if (updatedGoals[c.stat] === undefined) {
          updatedGoals[c.stat] = 50;
          changed = true;
        }
      });
      return changed ? { ...p, goals: updatedGoals } : p;
    }));
  }, [winConditions]);

  const addPlayer = () => {
    if (players.length >= MAX_PLAYERS) return;
    setPlayers([
      ...players,
      {
        name: t('setupScreen.playerNumber', { number: players.length + 1, defaultValue: `Player ${players.length + 1}` }),
        isAi: false,
        goals: generateDefaultGoals(),
        characterIndex: players.length % CHARACTERS.length,
      }
    ]);
    setVisiblePlayer(players.length);
  };

  const removePlayer = (index: number) => {
    if (players.length <= 1) return;
    setPlayers(players.filter((_, i) => i !== index));
    setVisiblePlayer(current => Math.max(0, current >= index ? current - 1 : current));
  };

  const updatePlayer = (index: number, change: Partial<PlayerConfig>) => {
    setPlayers(players.map((player, i) => (i === index ? { ...player, ...change } : player)));
  };

  const updateGoal = (index: number, stat: string, value: number) => {
    const goal = Math.max(0, Math.min(100, value));
    updatePlayer(index, { goals: { ...players[index].goals, [stat]: goal } });
  };

  const isAllValid = players.every(p => p.name.trim() !== '');

  const handleConfirm = () => {
    onConfirm(players.map(p => {
      const goals: GoalAllotment = { ...p.goals };
      winConditions.forEach(c => { goals[c.stat] ??= 50; });
      return { ...p, goals };
    }));
  };

  return (
    <div className="fullscreen-overlay">
      <div className={`setup-screen setup-screen--players-${players.length}`} data-testid="setup-screen">
        <div className="setup-screen__header">
          <h2>{t('setupScreen.title')}</h2>
          {players.length > 1 && (
            <div className="setup-screen__tabs" role="group" aria-label={t('setupScreen.players', { defaultValue: 'Players' })}>
              {players.map((player, index) => (
                <button
                  key={index}
                  type="button"
                  className={`setup-screen__tab ${player.name.trim() ? '' : 'setup-screen__tab--invalid'}`}
                  aria-pressed={index === visiblePlayer}
                  data-testid={`setup-tab-${index}`}
                  onClick={() => setVisiblePlayer(index)}
                >
                  {player.name.trim() || index + 1}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="setup-screen__players">
          {players.map((player, index) => (
            <div
              key={index}
              className={`player-setup-card ${index === visiblePlayer ? 'player-setup-card--visible' : ''}`}
              data-testid={`player-setup-${index}`}
            >
              <div className="player-setup-card__identity">
                <div className="player-setup-card__title">
                  <h3>{t('setupScreen.playerX', { count: index + 1 })}</h3>
                  <label className="player-setup-card__ai">
                    <input
                      type="checkbox"
                      checked={player.isAi}
                      onChange={(e) => updatePlayer(index, { isAi: e.target.checked })}
                    />
                    {t('setupScreen.isAi')}
                  </label>
                  {players.length > 1 && (
                    <button
                      type="button"
                      className="player-setup-card__remove"
                      aria-label={t('setupScreen.removePlayer', { defaultValue: 'Remove player' })}
                      onClick={() => removePlayer(index)}
                    >
                      ✕
                    </button>
                  )}
                </div>

                <label className="player-setup-card__name">
                  <span>{t('setupScreen.name')}</span>
                  <input
                    type="text"
                    value={player.name}
                    onChange={(e) => updatePlayer(index, { name: e.target.value })}
                  />
                </label>

                <div className="player-setup-card__characters" role="group" aria-label={t('setupScreen.character', { defaultValue: 'Select Character' })}>
                  {CHARACTERS.map((charIdx) => (
                    <button
                      key={charIdx}
                      type="button"
                      className="player-setup-card__character"
                      data-testid={`player-${index}-char-${charIdx}`}
                      aria-pressed={(player.characterIndex ?? index) === charIdx}
                      onClick={() => updatePlayer(index, { characterIndex: charIdx })}
                    >
                      <img src={`/assets/chars/avatars/char_${charIdx}.png`} alt="" />
                      <span>{charIdx === 0 ? 'Jones' : charIdx}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="player-setup-card__goals">
                {winConditions.map((cond) => {
                  const goalVal = player.goals[cond.stat] ?? 50;
                  return (
                    <label key={cond.stat} className="setup-screen__goal">
                      <span className="setup-screen__goal-label">
                        <span>{t(`setupScreen.${cond.stat}`, { defaultValue: cond.label })}</span>
                        <span>{goalVal}%</span>
                      </span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={goalVal}
                        onChange={(e) => updateGoal(index, cond.stat, parseInt(e.target.value, 10))}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="setup-screen__footer">
          {notice && <p className="setup-screen__notice" data-testid="setup-notice">{notice}</p>}
          {onBack && (
            <button type="button" className="action-panel__btn" data-testid="btn-setup-back" onClick={onBack}>
              {t('app.back', { defaultValue: 'Back' })}
            </button>
          )}
          {players.length < MAX_PLAYERS && (
            <button type="button" className="action-panel__btn setup-screen__add" onClick={addPlayer}>
              {t('setupScreen.addPlayer')}
            </button>
          )}
          <button
            type="button"
            className="action-panel__btn setup-screen__start"
            onClick={handleConfirm}
            disabled={!isAllValid}
          >
            {t('setupScreen.startLife')}
          </button>
        </div>
      </div>
    </div>
  );
};
