import { useTranslation } from 'react-i18next';
import { calcShiftPay, getBusyWeekModifiers } from '../../../engine/jobEngine';
import { formatHours } from '../../../engine/statMath';
import { describeWorkplace, type WorkViewProps } from './workShift';

/** The single "work a shift" card of campaigns without work modes. */
export function ClassicShiftCard({ isNarrow, ...props }: WorkViewProps & { isNarrow: boolean }) {
  const { t } = useTranslation();
  const { player, job, onAction } = props;
  const { rules, shiftHours, isBusy, isHelpful } = describeWorkplace(props);

  const canWork = player.hoursRemaining > 0;
  const pay = calcShiftPay(
    player.currentWage || job.baseWage,
    canWork ? Math.min(shiftHours, player.hoursRemaining) : shiftHours,
    shiftHours,
    getBusyWeekModifiers(rules, isBusy).wageMultiplier
  );
  const cost = formatHours(shiftHours);

  return (
    <div
      className="work-shift-card"
      style={{
        width: '100%',
        maxWidth: isNarrow ? '100%' : '300px',
        background: 'linear-gradient(165deg, rgba(13, 35, 58, 0.95) 0%, rgba(6, 18, 31, 0.98) 100%)',
        border: '2px solid #38bdf8',
        borderRadius: '10px',
        padding: '10px 12px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '8px',
        boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
        boxSizing: 'border-box'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{
          fontSize: '0.65rem',
          fontWeight: 'bold',
          padding: '2px 6px',
          borderRadius: '4px',
          background: 'rgba(56, 189, 248, 0.2)',
          color: '#38bdf8',
          border: '1px solid #38bdf8'
        }}>
          {t('shiftView.shiftTag', { defaultValue: 'SHIFT' })}
        </span>
        {isHelpful && (
          <span style={{ fontSize: '0.72rem', color: '#a5f3fc', fontWeight: 'bold' }}>
            {t('shiftView.hours', { hours: cost, defaultValue: `⏳ ${cost} hrs` })}
          </span>
        )}
      </div>

      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '1.6rem', margin: '2px 0' }}>💼</div>
        <h4 style={{ margin: 0, fontSize: '1.02rem', color: '#fff', fontWeight: 'bold' }}>
          {t('workStation.workShiftTitle', { defaultValue: 'Work Shift' })}
        </h4>
        <div style={{ fontSize: '0.90rem', color: '#34d399', fontWeight: 'bold', marginTop: '2px' }}>
          {t('shiftView.pay', { pay, defaultValue: `+$${pay} Pay` })}
        </div>
      </div>

      <button
        id={`work-${job.id}`}
        data-testid="work-mode-work_work"
        data-action-target={`work-${job.id}`}
        onClick={() => onAction({ type: 'work', jobId: job.id })}
        style={{
          width: '100%',
          padding: '8px',
          background: canWork ? 'linear-gradient(145deg, #0284c7 0%, #0369a1 100%)' : '#334155',
          color: canWork ? '#fff' : '#64748b',
          border: canWork ? '1px solid #38bdf8' : 'none',
          borderRadius: '6px',
          fontWeight: 'bold',
          fontSize: '0.85rem',
          cursor: canWork ? 'pointer' : 'not-allowed',
          boxShadow: canWork ? '0 0 10px rgba(56, 189, 248, 0.4)' : 'none',
          transition: 'all 0.15s ease'
        }}
      >
        💼 {isHelpful
          ? t('workStation.workShift', { cost, defaultValue: `Work Shift (${cost}h)` })
          : t('workStation.workShiftBasic', { defaultValue: 'Work Shift' })}
      </button>
    </div>
  );
}
