import { useTranslation } from 'react-i18next';
import { calcHostMessGenerated } from '../../../../engine/actions/homeActions';
import { formatHours, messGrowth } from '../../../../engine/statMath';
import { MessIcon } from '../../../icons/MessIcon';
import { scopedTranslate } from '../../../scopedTranslate';
import { describeMealOptions, type RelaxForecast } from '../homeStatus';
import { BLUE_BADGE, CardButton, CardStats, GREEN_BADGE, HomeActionCard, INLINE_ICON, StatsRow } from './HomeActionCard';
import type { WingCardProps } from './HomeWing';

/** `+3`, or `+1..+3` when the outcome varies. */
function formatRange(min: number, max: number, format: (value: number) => string, separator: string): string {
  return min === max ? format(min) : `${format(min)}${separator}${format(max)}`;
}

function RelaxGains({ relax, tracksMess }: { relax: RelaxForecast; tracksMess: boolean }) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'homeWing');
  const gains = (
    <div style={{ color: '#86efac', display: 'flex', flexWrap: 'wrap', gap: '4px', fontWeight: 600 }}>
      {relax.maxPhysical > 0 ? (
        <span style={{ color: '#fdba74' }}>{say('maxPhysical', `+${relax.maxPhysical} Max 💪`, { amount: relax.maxPhysical })}</span>
      ) : relax.isAtGlobalMaxPhysical ? (
        <span style={{ color: '#94a3b8' }}>{say('maxed', '💪 Maxed')}</span>
      ) : (
        <span>{say('physical', `+${relax.physical} 💪 Phys`, { amount: relax.physical })}</span>
      )}
      <span>{say('mental', `+${relax.mental} 🧠 Mental`, { amount: relax.mental })}</span>
      {tracksMess && relax.mess > 0 && (
        <span style={{ color: '#f59e0b', ...INLINE_ICON }}>
          +{relax.mess} <MessIcon />
        </span>
      )}
    </div>
  );
  if (relax.isFed) return gains;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
      {gains}
      <div style={{ color: '#fca5a5', fontWeight: 700, fontSize: '0.66rem' }}>
        {say('starving', '⚠️ Starving: -1 Max 💪 & 🧠!')}
      </div>
    </div>
  );
}

/** Offers the quickest way to a meal before relaxing on an empty stomach. */
function NotFedPrompt({ player, campaign, actions }: Pick<WingCardProps, 'player' | 'campaign' | 'actions'>) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'homeWing');
  const { fresh, canned } = describeMealOptions(player, campaign);
  const { onAction, onOpenPantry } = actions;
  const prepareFood = () => {
    if (onAction && fresh.canPrepare) onAction({ type: 'prep_meal', mealType: fresh.method });
    else if (onAction && canned.canPrepare) onAction({ type: 'prep_meal', mealType: 'canned' });
    else onOpenPantry?.();
  };
  return (
    <div style={{
      background: 'rgba(239, 68, 68, 0.15)',
      border: '1px solid rgba(239, 68, 68, 0.4)',
      borderRadius: '6px',
      padding: '5px 8px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '6px'
    }}>
      <span style={{ color: '#fca5a5', fontSize: '0.66rem', fontWeight: 700 }}>
        {say('notFed', '⚠️ Not fed yet')}
      </span>
      <button
        type="button"
        data-testid="btn-relax-cook-first"
        onClick={prepareFood}
        style={{
          background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
          border: '1px solid #10b981',
          borderRadius: '4px',
          color: '#fff',
          padding: '3px 8px',
          fontSize: '0.66rem',
          fontWeight: 800,
          cursor: 'pointer',
          whiteSpace: 'nowrap'
        }}
      >
        {fresh.canPrepare
          ? say('prepFresh', `🍳 Prep Fresh (${fresh.hours}h)`, { hours: fresh.hours })
          : canned.canPrepare
            ? say('eatCan', `🥫 Eat Can (${canned.hours}h)`, { hours: canned.hours })
            : say('openKitchen', '🍳 Open Kitchen')}
      </button>
    </div>
  );
}

export function RelaxCard({ player, rules, campaign, home, actions, onHelp }: WingCardProps) {
  const { t } = useTranslation();
  const { relax } = home;
  const title = t('homeRelax.buttonBasic', { defaultValue: 'Relax' });
  return (
    <HomeActionCard
      testId="home-card-relax"
      icon="🛌"
      title={title}
      badge={`⏳ ${formatHours(relax.hours)}h`}
      badgeTone={GREEN_BADGE}
      borderColor="#10b981"
      shade="rgba(6, 22, 14, 0.98)"
      onHelp={() => onHelp('relax')}
    >
      <CardStats>
        {rules?.usePhysicalMentalConditions ? (
          <RelaxGains relax={relax} tracksMess={!!rules.trackMess} />
        ) : (
          <div style={{ color: '#86efac', fontWeight: 600 }}>
            {t('homeWing.relaxation', { amount: relax.relaxation, defaultValue: `+${relax.relaxation} 🛌 Relaxation` })}
          </div>
        )}
      </CardStats>
      {rules?.enableCookingSystem && !relax.isFed && (
        <NotFedPrompt player={player} campaign={campaign} actions={actions} />
      )}
      <CardButton
        testId="btn-relax"
        actionTarget="relax"
        label={title}
        onClick={actions.onRelax}
        isUnavailable={relax.isDisabled}
        background="linear-gradient(135deg, #10b981 0%, #059669 100%)"
        glow="rgba(16, 185, 129, 0.4)"
        color="#000"
      />
    </HomeActionCard>
  );
}

export function HostCard({ player, campaign, home, actions, onHelp }: WingCardProps) {
  const { t } = useTranslation();
  const { host } = home;
  if (!host) return null;

  const title = t('homeRelax.btnHost', { defaultValue: 'Host' });
  const { hasDishwasher } = describeMealOptions(player, campaign).kitchen;
  const messFrom = (guests: number) => calcHostMessGenerated(guests * messGrowth(player.mess || 0), hasDishwasher);
  const gain = (value: number) => `+${value}`;
  return (
    <HomeActionCard
      testId="home-card-host"
      icon="🎉"
      title={title}
      badge={`⏳ ${host.timeCost}h`}
      badgeTone={BLUE_BADGE}
      borderColor={host.isHalfRewardExpected ? '#f59e0b' : '#38bdf8'}
      shade="rgba(8, 20, 36, 0.98)"
      onHelp={() => onHelp('host')}
    >
      <CardStats gap="3px">
        <StatsRow style={{ color: '#38bdf8', fontWeight: 600 }}>
          <span>{formatRange(host.minReward, host.maxReward, gain, '..')} 👥 {t('homeWing.social', { defaultValue: 'Social' })}</span>
          <span style={{ color: '#f87171' }}>-{formatRange(host.minCashNeeded, host.maxCashNeeded, cash => `$${cash}`, '–')}</span>
        </StatsRow>
        <StatsRow style={{ color: '#94a3b8', fontSize: '0.66rem' }}>
          <span style={{ color: '#fca5a5' }}>-1 💪</span>
          <span style={{ color: '#f59e0b', ...INLINE_ICON }}>
            {formatRange(messFrom(host.effectiveMinGuests), messFrom(host.effectiveMaxGuests), gain, '..')} <MessIcon />
          </span>
        </StatsRow>
      </CardStats>
      <CardButton
        testId="btn-socialize"
        actionTarget="socialize"
        label={title}
        onClick={actions.onHost}
        isUnavailable={host.isDisabled}
        explainsRefusal
        background="linear-gradient(135deg, #0284c7 0%, #0369a1 100%)"
        glow="rgba(2, 132, 199, 0.4)"
      />
    </HomeActionCard>
  );
}
