import { useTranslation } from 'react-i18next';
import type { ControllerAction } from '../../engine/gameController';
import type { BuildingDef, CampaignBundle } from '../../engine/dataLoader';
import type { GameRules, PlayerState } from '../../engine/gameState';
import { formatHours, roundToResolution } from '../../engine/statMath';
import { isAdvancedStatRules } from '../../engine/rules';
import { getParkEncounterOdds, getParkWorkoutBaseline } from '../../engine/actions/parkActions';
import { translateEngineText } from '../../locales/engineText';
import { scopedTranslate } from '../scopedTranslate';

interface ParkPanelProps {
  building: BuildingDef;
  player: PlayerState;
  campaign: CampaignBundle;
  rules: GameRules;
  onAction: (action: ControllerAction) => Promise<any>;
  onOpenHelp: (mode: 'relax' | 'workout') => void;
}

export function ParkPanel({ building, player, campaign, rules, onAction, onOpenHelp }: ParkPanelProps) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'parkPanel');

  const allowPartialPark = Boolean(rules?.allowPartialHours || rules?.proportionalDivisibleActions);
  const actualHours = allowPartialPark ? Math.min(3, player.hoursRemaining) : 3;
  const ratio = actualHours / 3;
  const isPartial = allowPartialPark && actualHours < 3;
  const hours = formatHours(actualHours > 0 ? actualHours : 3);
  const hoursLabel = say('hours', `⏳ -${hours}h`, { hours });
  const isRelaxDisabled = player.hoursRemaining <= 0 || (!allowPartialPark && player.hoursRemaining < 3);
  const curPhys = player.physicalCondition ?? 50;
  const curMental = player.mentalCondition ?? 50;
  const isWorkoutExhausted = Boolean(rules?.usePhysicalMentalConditions && curPhys < 15);
  const isWorkoutDisabled = player.hoursRemaining <= 0 || (!allowPartialPark && player.hoursRemaining < 3) || isWorkoutExhausted;
  const workoutStrainChance = (rules?.usePhysicalMentalConditions && !isWorkoutExhausted && (curPhys < 20 || curMental < 20))
    ? Math.min(0.60, Math.max(0, (20 - curPhys) * 0.05) + Math.max(0, (20 - curMental) * 0.05))
    : 0;
  const isEncounterPark = Boolean(rules?.enableParkSystem ?? rules?.usePhysicalMentalConditions);
  const parkOdds = getParkEncounterOdds(player, rules);
  const conditionRes = rules?.conditionResolution ?? 0.5;

  const relaxesThisTurn = player.turnFlags?.parkRelaxesThisTurn || 0;
  const workoutsThisTurn = player.turnFlags?.parkWorkoutsThisTurn || 0;

  // Dynamic baseline stat summary
  let relaxStatSummary = '';
  if (rules?.usePhysicalMentalConditions) {
    let pGain = relaxesThisTurn === 0 ? 3 : (relaxesThisTurn === 1 ? 1 : 0);
    let mGain = relaxesThisTurn === 0 ? 3 : (relaxesThisTurn === 1 ? 1 : 0);
    if (isPartial) {
      if (pGain > 0) pGain = Math.max(conditionRes, roundToResolution(pGain * ratio, conditionRes));
      if (mGain > 0) mGain = Math.max(conditionRes, roundToResolution(mGain * ratio, conditionRes));
    }
    relaxStatSummary = pGain > 0 || mGain > 0 ? `+${pGain} 💪 • +${mGain} 🧠` : '+0 😴';
  } else {
    let hGain = relaxesThisTurn === 0 ? 2 : (relaxesThisTurn === 1 ? 1 : 0);
    let rGain = relaxesThisTurn === 0 ? 2 : (relaxesThisTurn === 1 ? 1 : 0);
    if (isPartial) {
      if (hGain > 0) hGain = Math.max(0.5, roundToResolution(hGain * ratio, 0.5));
      if (rGain > 0) rGain = Math.max(0.5, roundToResolution(rGain * ratio, 0.5));
    }
    relaxStatSummary = `+${hGain} 😊 • +${rGain} 🛌`;
  }

  let workoutStatSummary = '';
  if (rules?.usePhysicalMentalConditions) {
    const statRulesObj = isAdvancedStatRules(campaign?.config?.statRules)
      ? campaign.config.statRules
      : undefined;
    const baseline = getParkWorkoutBaseline(
      player,
      rules,
      statRulesObj,
      actualHours > 0 ? actualHours : 3,
      3
    );
    const maxPart = baseline.maxPhysGain > 0
      ? `${say('maxPhysical', `+${baseline.maxPhysGain} Max 💪`, { amount: baseline.maxPhysGain })} • `
      : '';
    const mentalPart = baseline.mentalDelta > 0
      ? ` • +${baseline.mentalDelta} 🧠`
      : (baseline.mentalDelta < 0 ? ` • ${baseline.mentalDelta} 🧠` : '');
    workoutStatSummary = `${maxPart}-${baseline.physCost} 💪${mentalPart}`;
  } else {
    if (workoutsThisTurn > 0) {
      let rCost = workoutsThisTurn;
      if (isPartial) rCost = Math.max(0.5, roundToResolution(rCost * ratio, 0.5));
      workoutStatSummary = `-${rCost} 🛌`;
    } else {
      let rGain = 2;
      let hCost = 1;
      if (isPartial) {
        rGain = Math.max(0.5, roundToResolution(rGain * ratio, 0.5));
        hCost = Math.max(0.5, roundToResolution(hCost * ratio, 0.5));
      }
      workoutStatSummary = `+${rGain} 🛌 • -${hCost} 😊`;
    }
  }

  /** "⏳ -3h • +3 💪 • 🎴 1 Event Card" */
  const summarize = (stats: string) => {
    const cost = `${hoursLabel} • ${stats}`;
    if (!isEncounterPark) return say('summary', cost, { cost });
    const share = isPartial ? ` (${Math.round(ratio * 100)}%)` : '';
    return say('summaryWithCard', `${cost} • 🎴 1 Event Card${share}`, { cost, share });
  };
  const relaxSummary = summarize(relaxStatSummary);
  const workoutSummary = summarize(workoutStatSummary);
  const outfit = parkOdds.outfitTier === 'business'
    ? say('businessSuit', 'Business Suit')
    : say('dressClothes', 'Dress Clothes');
  const muggingPercent = Math.round(parkOdds.outfitMuggingChance * 100);
  const strainPercent = Math.round(workoutStrainChance * 100);
  const muggingRisk = say('muggingRisk', `🦹 +${muggingPercent}% Mugging Risk (${outfit})`, { percent: muggingPercent, outfit });

  return (
    <div className="interaction-panel park-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px' }}>
      <div style={{ fontSize: '14px', fontWeight: 'bold', borderBottom: '1px solid var(--border-color, #ccc)', paddingBottom: '6px' }}>
        🌳 {t(`building.${building.id}`, { defaultValue: building.name })}
      </div>
      <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted, #666)' }}>
        {translateEngineText(t, building.description || 'A pleasant green space to relax outdoors, condition your fitness, and meet the community.')}
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="game-button btn-secondary"
            disabled={isRelaxDisabled}
            onClick={() => onAction({ type: 'relax_park' })}
            title={say('relaxTooltip', `Spend peaceful time relaxing outdoors (${relaxSummary})`, { summary: relaxSummary })}
            style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', padding: '12px 8px' }}
          >
            <span style={{ fontSize: '20px' }}>🌳</span>
            <strong>{t('park.relax', 'Relax in Park')}</strong>
            <span style={{ fontSize: '11px', opacity: 0.85 }}>
              {relaxSummary}
            </span>
            {isEncounterPark && parkOdds.outfitMuggingChance > 0 && (
              <span style={{ fontSize: '11px', color: '#f87171', fontWeight: 'bold' }}>
                {muggingRisk}
              </span>
            )}
          </button>
          {isEncounterPark && (
            <button
              type="button"
              data-testid="park-help-relax"
              className="btn-help-inline"
              onClick={(e) => {
                e.stopPropagation();
                onOpenHelp('relax');
              }}
              title={say('relaxHelp', 'View expected outcomes and card probabilities')}
              style={{
                position: 'absolute',
                top: '6px',
                right: '6px',
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                padding: 0,
                background: 'rgba(255, 255, 255, 0.15)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                color: '#fff',
                fontSize: '11px',
                fontWeight: 'bold',
                cursor: 'pointer',
                zIndex: 2
              }}
            >
              ?
            </button>
          )}
        </div>

        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="game-button btn-secondary"
            disabled={isWorkoutDisabled}
            onClick={() => onAction({ type: 'workout_park' })}
            title={isWorkoutExhausted
              ? say('exhaustedTooltip', 'Too physically exhausted to work out (Requires ≥15 💪)')
              : say('workoutTooltip', `Fitness & cardiovascular conditioning (${workoutSummary})`, { summary: workoutSummary })}
            style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', padding: '12px 8px' }}
          >
            <span style={{ fontSize: '20px' }}>🏃</span>
            <strong>{t('park.workout', 'Workout in Park')}</strong>
            <span style={{ fontSize: '11px', opacity: 0.85 }}>
              {workoutSummary}
            </span>
            {workoutsThisTurn > 0 && (
              <span style={{ fontSize: '11px', color: '#f59e0b', fontWeight: 'bold' }}>
                {say('overtraining', `⚠️ Overtraining #${workoutsThisTurn + 1} (+${workoutsThisTurn} 💪/🧠 strain)`, {
                  session: workoutsThisTurn + 1, strain: workoutsThisTurn
                })}
              </span>
            )}
            {isEncounterPark && parkOdds.outfitMuggingChance > 0 && (
              <span style={{ fontSize: '11px', color: '#f87171', fontWeight: 'bold' }}>
                {muggingRisk}
              </span>
            )}
            {isWorkoutExhausted && (
              <span style={{ fontSize: '11px', color: '#f87171', fontWeight: 'bold' }}>
                {say('exhausted', '🚫 Needs ≥15 💪 Physical')}
              </span>
            )}
            {workoutStrainChance > 0 && (
              <span style={{ fontSize: '11px', color: '#f87171', fontWeight: 'bold' }}>
                {say('strainRisk', `🩹 ${strainPercent}% Strain Risk (-2 💪, no card)`, { percent: strainPercent })}
              </span>
            )}
          </button>
          {isEncounterPark && (
            <button
              type="button"
              data-testid="park-help-workout"
              className="btn-help-inline"
              onClick={(e) => {
                e.stopPropagation();
                onOpenHelp('workout');
              }}
              title={say('workoutHelp', 'View training pool, odds, and expected modifiers')}
              style={{
                position: 'absolute',
                top: '6px',
                right: '6px',
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                padding: 0,
                background: 'rgba(255, 255, 255, 0.15)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                color: '#fff',
                fontSize: '11px',
                fontWeight: 'bold',
                cursor: 'pointer',
                zIndex: 2
              }}
            >
              ?
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
