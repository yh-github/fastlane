import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { formatHours } from '../../../engine/statMath';
import { scopedTranslate } from '../../scopedTranslate';
import { ShiftModeCard } from './ShiftModeCard';
import { useWorkDialogs } from './useWorkDialogs';
import { describeWorkplace, formatWage, summarizeShift, type WorkViewProps } from './workShift';

const recordStyle: CSSProperties = { fontSize: '0.74rem', fontWeight: 'bold', padding: '1px 6px', borderRadius: '4px' };
const chipStyle: CSSProperties = { padding: '1px 5px', borderRadius: '4px' };

/** The work modes as a row of cards inside the building window. */
export function ShiftModeGrid(props: WorkViewProps) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'shiftView');
  const { player, job, onClose } = props;
  const { isHelpful } = describeWorkplace(props);
  const summary = summarizeShift(props);
  const { innovationsCount, locationInitiatives, locationMistakes, turnMistakes } = summary;
  const { dialogs, showHelp, explainLocked } = useWorkDialogs({ ...props, summary });

  return (
    <>
      {dialogs}
      <div
        className="work-cards-deck"
        style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%', boxSizing: 'border-box' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid rgba(255,255,255,0.12)', paddingBottom: '6px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#fff', fontWeight: 'bold' }}>
              💼 {t(`job.${job.id}`, { defaultValue: job.title })}
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '2px' }}>
              <span style={{ fontSize: '0.85rem', color: '#00e5ff', fontWeight: 'bold' }}>
                {formatWage(player.currentWage || job.baseWage, isHelpful ? formatHours(summary.hoursToWork) : undefined, t)}
                {summary.tier === 'grind' && ` ${say('grindNote', '[Grind]')}`}
                {summary.tier === 'overtime' && ` ${say('overtimeNote', '[Overtime]')}`}
              </span>
              {locationInitiatives > 0 && (
                <span style={{ ...recordStyle, color: '#f59e0b', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                  {say('initiatives', `🌟 ${locationInitiatives} Initiatives (+${locationInitiatives * 3}% standing)`, {
                    amount: locationInitiatives, percent: locationInitiatives * 3
                  })}
                </span>
              )}
              {locationMistakes > 0 && (
                <span style={{ ...recordStyle, color: '#f87171', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                  {say('incidents', `⚠️ ${locationMistakes} Incidents`, { amount: locationMistakes })}
                </span>
              )}
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              style={{
                padding: '3px 8px',
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '6px',
                color: '#e2e8f0',
                fontSize: '0.78rem',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              ✕ {t('common.close', { defaultValue: 'Close' })}
            </button>
          )}
        </div>

        {(innovationsCount > 0 || locationMistakes > 0 || turnMistakes > 0) && (
          <div style={{ display: 'flex', gap: '6px', fontSize: '0.70rem' }}>
            {innovationsCount > 0 && (
              <span style={{ ...chipStyle, background: 'rgba(0, 229, 255, 0.15)', color: '#00e5ff', border: '1px solid #00e5ff', fontWeight: 'bold' }}>
                {say('innovations', `💡 ${innovationsCount} Innovations`, { amount: innovationsCount })}
              </span>
            )}
            {turnMistakes > 0 && (
              <span style={{ ...chipStyle, background: 'rgba(255, 77, 77, 0.18)', color: '#ff6b6b', border: '1px solid #ff4d4d', fontWeight: 'bold' }}>
                {say('turnMistakes', `⚠️ ${turnMistakes} Turn Mistakes`, { amount: turnMistakes })}
              </span>
            )}
            {locationMistakes > 0 && (
              <span style={{ ...chipStyle, background: 'rgba(255, 179, 0, 0.18)', color: '#ffb300', border: '1px solid #ffb300' }}>
                {say('mistakesHere', `⚠️ ${locationMistakes} Here`, { amount: locationMistakes })}
              </span>
            )}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
          {summary.modes.map(mode => (
            <ShiftModeCard
              key={mode.id}
              view={props}
              mode={mode}
              summary={summary}
              isInWing={false}
              onHelp={() => showHelp(mode.id)}
              onLocked={() => explainLocked(mode)}
            />
          ))}
        </div>
      </div>
    </>
  );
}
