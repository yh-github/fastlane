import { useTranslation } from 'react-i18next';
import type { MistakeBreakdownItem, ModifierBreakdownItem, WorkShiftOption } from '../../../engine/jobEngine';
import { translateEngineText } from '../../../locales/engineText';
import { scopedTranslate } from '../../scopedTranslate';

/** How the condition cost and the mistake risk of a way of working add up. */
export function ShiftCostBreakdown({ mode }: { mode: WorkShiftOption }) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'shiftCost');
  const breakdown = mode.modifierBreakdown;
  if (!breakdown) return null;
  const causes = breakdown.mistakeBreakdown ?? [];
  return (
    <div
      data-testid="work-help-modifier-breakdown"
      style={{
        padding: '12px 14px',
        borderRadius: '8px',
        background: 'rgba(15, 23, 42, 0.75)',
        border: '1px solid rgba(56, 189, 248, 0.35)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px'
      }}
    >
      <h4 style={{ margin: 0, fontSize: '0.86rem', color: '#facc15', display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span>🧮</span>
        <span>{t('workStation.helpComputationTitle', { defaultValue: 'Condition Cost & Modifier Computation' })}</span>
      </h4>

      <ConditionCost
        title={say('mentalCost', 'Mental Condition Cost:')}
        totalTitle={say('mentalTotal', 'Total Mental Cost:')}
        icon="🧠"
        color="#93c5fd"
        base={breakdown.mentalBase > 0 ? `-${breakdown.mentalBase}` : '0'}
        modifiers={breakdown.mentalModifiers}
        total={breakdown.totalMentalCost}
      />
      <ConditionCost
        title={say('physicalCost', 'Physical Condition Cost:')}
        totalTitle={say('physicalTotal', 'Total Physical Cost:')}
        icon="💪"
        color="#fca5a5"
        base={`-${breakdown.physicalBase}`}
        modifiers={breakdown.physicalModifiers}
        total={breakdown.totalPhysicalCost}
      />
      {causes.length > 0 ? <MistakeCauses mode={mode} causes={causes} /> : <MistakeTotals mode={mode} />}
    </div>
  );
}

function ConditionCost({ title, totalTitle, icon, color, base, modifiers, total }: {
  title: string;
  totalTitle: string;
  icon: string;
  color: string;
  base: string;
  modifiers: ModifierBreakdownItem[];
  total: number;
}) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'shiftCost');
  const totalColor = total > 0 ? '#f87171' : '#34d399';
  return (
    <div style={{ fontSize: '0.78rem', background: 'rgba(0, 0, 0, 0.3)', padding: '8px', borderRadius: '6px' }}>
      <div style={{ fontWeight: 'bold', color, marginBottom: '4px', display: 'flex', justifyContent: 'space-between' }}>
        <span>{icon} {title}</span>
        <span dir="ltr" style={{ color: totalColor }}>{total > 0 ? `-${total} ${icon}` : `0 ${icon}`}</span>
      </div>
      <ul style={{ margin: 0, paddingInlineStart: '18px', color: '#cbd5e1', lineHeight: '1.45' }}>
        <li>{say('base', 'Base shift cost:')} <strong dir="ltr">{base} {icon}</strong></li>
        {modifiers.map((modifier, i) => (
          <li key={i}>
            {translateEngineText(t, modifier.label)}: <strong dir="ltr" style={{ color: '#fca5a5' }}>-{modifier.amount} {icon}</strong>
          </li>
        ))}
        <li style={{ borderTop: '1px solid rgba(255,255,255,0.1)', marginTop: '4px', paddingTop: '2px', fontWeight: 'bold' }}>
          {totalTitle} <span dir="ltr" style={{ color: totalColor }}>-{total} {icon}</span>
        </li>
      </ul>
    </div>
  );
}

function MistakeCauses({ mode, causes }: { mode: WorkShiftOption; causes: MistakeBreakdownItem[] }) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'shiftCost');
  const total = mode.totalMistakeChance ?? 0;
  const isRisky = total > 0;
  return (
    <div
      data-testid="work-help-mistake-breakdown"
      style={{
        fontSize: '0.78rem',
        background: isRisky ? 'rgba(239, 68, 68, 0.10)' : 'rgba(16, 185, 129, 0.08)',
        padding: '10px',
        borderRadius: '6px',
        border: isRisky ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(16, 185, 129, 0.25)',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      }}
    >
      <div style={{ fontWeight: 'bold', color: isRisky ? '#f87171' : '#34d399', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <span>{say('totalRisk', '⚠️ Total Mistake Risk:')}</span>
          <span style={{ fontSize: '0.90rem' }}>{(total * 100).toFixed(1)}%</span>
        </span>
        <span style={{ fontSize: '0.64rem', color: '#94a3b8', fontWeight: 'normal' }}>
          {say('formula', 'Compound formula: 1 - ∏(1 - Risk)')}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {causes.map(cause => {
          const chance = (cause.chance * 100).toFixed(1);
          const rate = (cause.ratePerPoint * 100).toFixed(2);
          return (
            <div
              key={cause.type}
              style={{
                background: cause.isTriggered ? 'rgba(239, 68, 68, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                border: cause.isTriggered ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(255, 255, 255, 0.06)',
                borderRadius: '5px',
                padding: '6px 8px',
                display: 'flex',
                flexDirection: 'column',
                gap: '2px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 'bold', color: cause.isTriggered ? '#fca5a5' : '#cbd5e1' }}>
                  {cause.icon} {translateEngineText(t, cause.label)}
                </span>
                <span style={{ fontWeight: 'bold', fontSize: '0.74rem', color: cause.isTriggered ? '#ef4444' : '#34d399' }}>
                  {cause.isTriggered ? say('risk', `⚠️ ${chance}% Risk`, { chance }) : say('safe', '✓ 0.0% (Safe)')}
                </span>
              </div>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', lineHeight: '1.3' }}>
                {translateEngineText(t, cause.explanation)}
              </div>
              <div style={{ fontSize: '0.64rem', color: '#64748b' }}>
                {say('limits', `Current: ${cause.currentStat} | Safe Threshold: ≥ ${cause.threshold} | Rate: ${rate}%/pt`, {
                  current: cause.currentStat, threshold: cause.threshold, rate
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** For summaries that only carry the totals. */
function MistakeTotals({ mode }: { mode: WorkShiftOption }) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'shiftCost');
  if (!mode.totalMistakeChance) return null;
  const risks: Array<[string, number]> = [
    [say('physicalRisk', 'Physical Risk:'), mode.physMistakeChance ?? 0],
    [say('mentalRisk', 'Mental Risk:'), mode.mentalMistakeChance ?? 0],
    [say('socialRisk', 'Social Risk:'), mode.socialMistakeChance ?? 0],
  ];
  return (
    <div style={{ fontSize: '0.78rem', background: 'rgba(239, 68, 68, 0.1)', padding: '8px', borderRadius: '6px', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
      <div style={{ fontWeight: 'bold', color: '#f87171', marginBottom: '4px', display: 'flex', justifyContent: 'space-between' }}>
        <span>{say('totalRisk', '⚠️ Total Mistake Risk:')}</span>
        <span>{(mode.totalMistakeChance * 100).toFixed(1)}%</span>
      </div>
      <div style={{ fontSize: '0.74rem', color: '#e2e8f0', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
        {risks.filter(([, chance]) => chance > 0).map(([label, chance]) => (
          <span key={label}>{label} <strong>{(chance * 100).toFixed(1)}%</strong></span>
        ))}
      </div>
    </div>
  );
}
