import { useTranslation } from 'react-i18next';
import type { ControllerAction } from '../../engine/gameController';
import type { GameRules, PlayerState } from '../../engine/gameState';
import { getArcadeBaseline } from '../../engine/actions/parkActions';
import { formatHours } from '../../engine/statMath';
import { scopedTranslate } from '../scopedTranslate';

interface ArcadeCornerProps {
  player: PlayerState;
  rules: GameRules;
  compact: boolean;
  onAction: (action: ControllerAction) => Promise<any>;
}

export function ArcadeCorner({ player, rules, compact, onAction }: ArcadeCornerProps) {
  const { t } = useTranslation();
  const isPhysMental = Boolean(rules?.usePhysicalMentalConditions);
  const allowPartial = Boolean(rules?.allowPartialHours || rules?.proportionalDivisibleActions);
  const baseHours = 2;
  const baseline = getArcadeBaseline(player, rules, baseHours);
  const {
    playsBefore: plays,
    actualHours,
    cashCost: costDisplay,
    mentalDelta: mentalGain,
    socialDelta: socialGain,
    physDelta,
    happyDelta: happyGain
  } = baseline;
  const physPenalty = Math.abs(physDelta);
  const say = scopedTranslate(t, 'arcade');
  const hours = formatHours(actualHours);

  const cost = say('cost', `⏳ -${hours}h • 💰 -$${costDisplay}`, { hours, cost: costDisplay });
  const repeatNote = !isPhysMental
    ? say('repeat', '(Repeat)')
    : plays === 1 ? say('repeatFatigue', '(Repeat fatigue)') : say('fatigued', '(Fatigued)');
  const changes = !isPhysMental
    ? (plays === 0 ? `+${happyGain} 😊` : '0 😊')
    : plays === 0
      ? `+${mentalGain} 🧠 • +${socialGain} 👥`
      : `${plays === 1 ? `+${mentalGain}` : 0} 🧠 • -${physPenalty} 💪`;
  const note = plays > 0 ? ` ${repeatNote}` : '';
  const benefitDisplay = (
    <span style={plays > 0 ? { color: '#f59e0b' } : undefined}>
      {say('summary', `${cost} • ${changes} • 🕹️ Bonus Card${note}`, { cost, changes, note })}
    </span>
  );

  const notEnoughHours = allowPartial ? player.hoursRemaining <= 0 : player.hoursRemaining < baseHours;
  const notEnoughMoney = player.money < costDisplay;

  return (
    <div
      className="arcade-corner"
      style={{
        marginBottom: compact ? '6px' : '10px',
        padding: compact ? '6px 10px' : '10px 14px',
        background: 'rgba(245, 158, 11, 0.12)',
        border: '1px solid rgba(245, 158, 11, 0.4)',
        borderRadius: '6px',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '8px',
        flexShrink: 0
      }}
    >
      <div style={{ minWidth: 0, flex: '1 1 220px' }}>
        <div style={{ fontWeight: 'bold', fontSize: '13px', color: 'var(--text-color, #e0e0ff)', lineHeight: 1.25 }}>🕹️ {t('arcade.title', { defaultValue: 'Pirate Arcade Corner' })}</div>
        <div style={{ fontSize: '12px', opacity: 0.9, marginTop: '2px', lineHeight: 1.3 }}>{benefitDisplay}</div>
      </div>
      <button
        type="button"
        className="game-button btn-secondary"
        disabled={notEnoughHours || notEnoughMoney}
        title={notEnoughHours
          ? say('noTime', 'Not enough hours remaining')
          : notEnoughMoney
            ? say('noMoney', `Needs $${costDisplay}`, { cost: costDisplay })
            : say('odds', '80% Pick 1 of 2 Arcade Cards • 20% Mild Glitch')}
        onClick={() => onAction({ type: 'play_arcade' })}
        style={{ whiteSpace: 'nowrap', padding: '6px 12px', flexShrink: 0 }}
      >
        {say('play', `Play Arcade (💰 $${costDisplay})`, { cost: costDisplay })}
      </button>
    </div>
  );
}
