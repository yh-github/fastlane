import { useTranslation } from 'react-i18next';
import { scopedTranslate } from '../../../scopedTranslate';
import { describeMealOptions, labelCannedMeal, labelFreshMeal, type MealOptions } from '../homeStatus';
import { type BadgeTone, CardStats, GREEN_BADGE, HomeActionCard, StatsRow } from './HomeActionCard';
import type { HomeActions, WingCardProps } from './HomeWing';

const FREEZER_BADGE: BadgeTone = { background: '#0c4a6e', color: '#7dd3fc', border: '#0284c7' };
const NO_COLD_BADGE: BadgeTone = { background: '#78350f', color: '#fde68a', border: '#d97706' };

interface MealButtonProps {
  testId: string;
  label: string;
  canPrepare: boolean;
  onClick: () => void;
  tone: BadgeTone;
}

function MealButton({ testId, label, canPrepare, onClick, tone }: MealButtonProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      disabled={!canPrepare}
      onClick={onClick}
      style={{
        background: canPrepare ? tone.background : '#374151',
        border: `1px solid ${canPrepare ? tone.border : '#4b5563'}`,
        borderRadius: '4px',
        color: canPrepare ? tone.color : '#9ca3af',
        padding: '5px 6px',
        fontSize: '0.68rem',
        fontWeight: 'bold',
        cursor: canPrepare ? 'pointer' : 'not-allowed',
        textAlign: 'start'
      }}
    >
      {label}
    </button>
  );
}

function QuickMeals({ meals, isFed, onAction }: { meals: MealOptions; isFed: boolean; onAction: NonNullable<HomeActions['onAction']> }) {
  const { t } = useTranslation();
  const { fresh, canned } = meals;
  return (
    <>
      {fresh.units > 0 && (
        <MealButton
          testId="btn-wing-cook-fresh"
          label={labelFreshMeal(fresh, t, true)}
          canPrepare={fresh.canPrepare}
          onClick={() => onAction({ type: 'prep_meal', mealType: fresh.method })}
          tone={{ background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', color: '#fff', border: '#10b981' }}
        />
      )}
      {canned.units > 0 && (
        <MealButton
          testId="btn-wing-eat-canned"
          label={labelCannedMeal(canned.hours, t)}
          canPrepare={canned.canPrepare}
          onClick={() => onAction({ type: 'prep_meal', mealType: 'canned' })}
          tone={{ background: 'rgba(217, 119, 6, 0.25)', color: '#fde68a', border: '#f59e0b' }}
        />
      )}
      {fresh.units === 0 && canned.units === 0 && (
        <div style={{ fontSize: '0.66rem', color: isFed ? '#86efac' : '#94a3b8' }}>
          {isFed
            ? t('homeWing.fedForWeek', { defaultValue: '✓ Fed for the week' })
            : t('homeWing.noFood', { defaultValue: 'No food in pantry' })}
        </div>
      )}
    </>
  );
}

export function PantryStatusCard({ player, rules, campaign, home, actions, onHelp }: WingCardProps) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'homeWing');
  const { onAction, onOpenPantry } = actions;
  const meals = describeMealOptions(player, campaign);
  const { fresh, canned } = meals;
  const canCook = !!rules?.enableCookingSystem;
  const { hasFridge, hasFreezer, capacity, spoiling } = home.coldStorage;
  const keepsFood = capacity > 0;
  const fastFoodCount = player.inventory?.fastFoodItems?.length || 0;

  let storage = { color: '#94a3b8', text: t('homeRelax.pantryStable', { defaultValue: '✓ Stable (no perishables)' }) };
  if (spoiling > 0) {
    const limit = keepsFood ? ` ${say('roomFor', `(room for ${capacity})`, { capacity })}` : '';
    storage = { color: '#fca5a5', text: `${say('spoils', `⚠️ ${spoiling} fresh spoils at turn end!`, { units: spoiling })}${limit}` };
  } else if (keepsFood) {
    storage = hasFridge
      ? { color: '#86efac', text: say('safe', '✓ Safe from spoilage') }
      : { color: '#7dd3fc', text: t('homeRelax.freezerOnly', { defaultValue: '❄️ Frozen storage (6 wks, +thaw time)' }) };
  }

  let cold = { badge: say('noCold', '⚠️ No Cold'), tone: NO_COLD_BADGE };
  if (keepsFood) {
    cold = {
      badge: hasFreezer ? say('freezer', '❄️ Freeze') : say('fridge', '🧊 Fridge'),
      tone: hasFridge ? GREEN_BADGE : FREEZER_BADGE
    };
  }

  return (
    <HomeActionCard
      testId="home-card-pantry"
      icon="🥫"
      title={t('homeRelax.btnPantry', { defaultValue: 'Pantry' })}
      badge={cold.badge}
      badgeTone={cold.tone}
      badgeFontSize="0.62rem"
      borderColor="#f59e0b"
      shade="rgba(28, 20, 10, 0.98)"
      onHelp={() => onHelp('pantry')}
    >
      <CardStats lineHeight={1.35} gap="2px">
        <StatsRow style={{ color: '#e2e8f0' }}>
          <span>🥗 {say('fresh', 'Fresh:')} <strong>{fresh.units}</strong></span>
          <span>🥫 {say('canned', 'Canned:')} <strong>{canned.units}</strong></span>
        </StatsRow>
        {fastFoodCount > 0 && (
          <div style={{ color: '#fbbf24', fontSize: '0.68rem' }}>
            🍔 {say('fastFood', 'Fast Food:')} <strong>{fastFoodCount}</strong>
          </div>
        )}
        <div style={{ color: storage.color, fontSize: '0.64rem', marginTop: '1px' }}>{storage.text}</div>
        {canCook && (
          <div style={{
            marginTop: '4px',
            paddingTop: '4px',
            borderTop: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px'
          }}>
            {onAction && <QuickMeals meals={meals} isFed={home.relax.isFed} onAction={onAction} />}
            {(!onAction || onOpenPantry) && (
              <button
                type="button"
                data-testid="btn-open-pantry-cooking"
                onClick={onOpenPantry}
                style={{
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  borderRadius: '4px',
                  color: '#cbd5e1',
                  padding: '3px 6px',
                  fontSize: '0.64rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                ⚙️ {t('homeRelax.btnKitchenOptions', { defaultValue: 'All Prep Options...' })}
              </button>
            )}
          </div>
        )}
      </CardStats>
    </HomeActionCard>
  );
}
