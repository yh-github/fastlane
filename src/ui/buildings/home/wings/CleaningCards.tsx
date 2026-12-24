import { useTranslation } from 'react-i18next';
import {
  formatHours, getRobotVacuumStatus, ROBOT_VACUUM_CLEAN_AMOUNT, ROBOT_VACUUM_CLUTTER_THRESHOLD, ROBOT_VACUUM_MIN_FREE_SPACE
} from '../../../../engine/statMath';
import { MessIcon } from '../../../icons/MessIcon';
import { scopedTranslate } from '../../../scopedTranslate';
import { BLUE_BADGE, CardButton, CardStats, HomeActionCard, INLINE_ICON, StatsRow } from './HomeActionCard';
import type { WingCardProps } from './HomeWing';

function RobotVacuumNote({ player, campaign, rules }: Pick<WingCardProps, 'player' | 'campaign' | 'rules'>) {
  const { t } = useTranslation();
  const vacuum = getRobotVacuumStatus(player, campaign, rules);
  if (!vacuum.isWorking) return null;

  const say = scopedTranslate(t, 'robotVacuum');
  const limits = { mess: ROBOT_VACUUM_CLUTTER_THRESHOLD, space: ROBOT_VACUUM_MIN_FREE_SPACE };
  let note = say('cramped', `⚠️ Robot Vacuum: Too cramped (< ${limits.space} free space!)`, limits);
  if (vacuum.canOperate) {
    note = say('active', `🤖 Robot Vacuum: Active (-${ROBOT_VACUUM_CLEAN_AMOUNT} 🧹 at turn start)`, { amount: ROBOT_VACUUM_CLEAN_AMOUNT });
  } else if (vacuum.isMessBlocked && vacuum.isSpaceBlocked) {
    note = say('blocked', `⚠️ Robot Vacuum: Blocked (Mess > ${limits.mess} & < ${limits.space} space!)`, limits);
  } else if (vacuum.isMessBlocked) {
    note = say('cluttered', `⚠️ Robot Vacuum: Stuck on clutter (Mess > ${limits.mess}!)`, limits);
  }
  return (
    <div style={{ fontSize: '0.62rem', fontWeight: 600, marginTop: '2px', color: vacuum.canOperate ? '#86efac' : '#fbbf24' }}>
      {note}
    </div>
  );
}

export function CleanCard({ player, rules, campaign, home, actions, onHelp }: WingCardProps) {
  const { t } = useTranslation();
  const { clean, space } = home;
  const removed = clean.minRemoved === clean.maxRemoved
    ? `-${clean.minRemoved}`
    : `-${clean.minRemoved}..-${clean.maxRemoved}`;

  let refusal: string | undefined;
  if (space.mess <= 0) refusal = t('action.error.alreadyClean', { defaultValue: 'Apartment is already spotless' });
  else if (clean.isDisabled) refusal = t('action.error.notEnoughTimeClean', { defaultValue: 'Not enough time or exhausted' });

  return (
    <HomeActionCard
      testId="home-card-clean"
      icon="🧹"
      title={t('homeRelax.diyCleanTitle', { defaultValue: 'DIY Clean' })}
      badge={`⏳ ${formatHours(clean.hours)}h`}
      badgeTone={BLUE_BADGE}
      borderColor="#38bdf8"
      shade="rgba(8, 20, 36, 0.98)"
      onHelp={() => onHelp('clean')}
    >
      <CardStats gap="3px">
        <StatsRow style={{ alignItems: 'center', fontWeight: 600 }}>
          <span style={{ color: '#86efac', ...INLINE_ICON }}>
            {removed} <MessIcon />
          </span>
          <span style={{ color: '#38bdf8' }}>{t('homeWing.free', { defaultValue: '$0 Free' })}</span>
        </StatsRow>
        <StatsRow style={{ alignItems: 'center', fontSize: '0.66rem' }}>
          {rules?.usePhysicalMentalConditions ? (
            <span style={{ color: '#fca5a5' }}>-{clean.physicalCost} 💪</span>
          ) : (
            <span style={{ color: '#94a3b8' }}>0 💪</span>
          )}
          <span style={{ color: '#94a3b8' }}>
            {t('homeRelax.manualLabor', { defaultValue: 'Manual Labor' })}
          </span>
        </StatsRow>
        <RobotVacuumNote player={player} campaign={campaign} rules={rules} />
      </CardStats>
      <CardButton
        testId="btn-clean"
        actionTarget="clean"
        label={t('homeRelax.btnClean', { defaultValue: 'Clean' })}
        onClick={actions.onClean}
        isUnavailable={clean.isDisabled}
        title={refusal}
        background="linear-gradient(135deg, #0284c7 0%, #0369a1 100%)"
        glow="rgba(2, 132, 199, 0.4)"
      />
    </HomeActionCard>
  );
}

export function CleaningServiceCard({ home, actions, onHelp }: WingCardProps) {
  const { t } = useTranslation();
  const { service, space } = home;

  let refusal: string | undefined;
  if (space.mess <= 0) refusal = t('action.error.alreadyClean', { defaultValue: 'Apartment is already spotless' });
  else if (service.isDisabled) refusal = t('action.error.cannotAffordService', { defaultValue: 'Not enough time or funds' });

  return (
    <HomeActionCard
      testId="home-card-service"
      icon="✨"
      title={t('homeRelax.proServiceTitle', { defaultValue: 'Pro Service' })}
      badge={`⏳ ${service.hours}h`}
      badgeTone={BLUE_BADGE}
      borderColor="#c084fc"
      shade="rgba(24, 12, 36, 0.98)"
      onHelp={() => onHelp('service')}
    >
      <CardStats gap="3px">
        <StatsRow style={{ alignItems: 'center', fontWeight: 600 }}>
          <span style={{ color: '#c084fc', ...INLINE_ICON }}>
            -10 <MessIcon />
          </span>
          <span style={{ color: service.canAfford ? '#f87171' : '#ef4444', fontWeight: 700 }}>
            -${service.price}
          </span>
        </StatsRow>
        <StatsRow style={{ alignItems: 'center', fontSize: '0.66rem' }}>
          <span style={{ color: '#86efac' }}>0 💪</span>
          <span style={{ color: '#94a3b8' }}>
            {t('homeRelax.proCleaners', { defaultValue: 'Pro Cleaners' })}
          </span>
        </StatsRow>
      </CardStats>
      <CardButton
        testId="btn-service"
        actionTarget="service"
        label={t('homeRelax.btnHireService', { defaultValue: 'Hire Service' })}
        onClick={actions.onHireService}
        isUnavailable={service.isDisabled}
        title={refusal}
        background="linear-gradient(135deg, #7e22ce 0%, #6b21a8 100%)"
        glow="rgba(126, 34, 206, 0.4)"
      />
    </HomeActionCard>
  );
}
