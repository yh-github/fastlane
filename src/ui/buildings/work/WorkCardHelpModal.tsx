import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { PlayerState } from '../../../engine/gameState';
import type { CampaignBundle, JobDef } from '../../../engine/dataLoader';
import type { WorkMode, WorkShiftSummary } from '../../../engine/jobEngine';
import type { StatRules } from '../../../engine/rules';
import { ShiftCostBreakdown } from './ShiftCostBreakdown';
import { ShiftProgress, ShiftTierGuide } from './ShiftTierGuide';
import { getWorkModeGuide, type GuideEntry } from './workModeGuide';

export interface WorkCardHelpModalProps {
  mode: WorkMode;
  job: JobDef;
  player: PlayerState;
  onClose: () => void;
  campaign?: CampaignBundle;
  summary?: WorkShiftSummary;
  statRules?: StatRules;
}

/** The strategy guide to one way of working. */
export function WorkCardHelpModal({ mode, job, player, onClose, campaign, summary, statRules }: WorkCardHelpModalProps) {
  const { t } = useTranslation();
  const guide = getWorkModeGuide(mode, { player, job, statRules: statRules || campaign?.config?.statRules, t });
  const { themeColor } = guide;
  const option = summary?.modes.find(m => m.id === mode);

  return createPortal(
    <div
      className="work-card-help-backdrop"
      data-testid={`work-help-modal-${mode}`}
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
        padding: '16px',
        boxSizing: 'border-box'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '540px',
          maxHeight: '85vh',
          overflowY: 'auto',
          borderRadius: '14px',
          border: `2px solid ${themeColor}`,
          boxShadow: `0 10px 40px rgba(0, 0, 0, 0.9), 0 0 25px ${guide.glowColor}`,
          background: 'linear-gradient(170deg, #131b2e 0%, #0a0f1d 100%)',
          padding: '20px',
          color: '#fff',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '1.6rem' }}>{guide.icon}</span>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#fff', fontWeight: 'bold' }}>
                {guide.title}
              </h3>
              <span style={{
                fontSize: '0.68rem',
                fontWeight: 'bold',
                letterSpacing: '0.08em',
                padding: '2px 6px',
                borderRadius: '4px',
                backgroundColor: `${themeColor}22`,
                color: themeColor,
                border: `1px solid ${themeColor}`,
                display: 'inline-block',
                marginTop: '3px'
              }}>
                {guide.badge}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            data-testid="btn-close-help"
            style={{
              background: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              borderRadius: '6px',
              color: '#ddd',
              width: '28px',
              height: '28px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              fontWeight: 'bold',
              fontSize: '0.9rem',
              transition: 'all 0.15s ease'
            }}
          >
            ✕
          </button>
        </div>

        {summary && <ShiftProgress summary={summary} />}
        {option && <ShiftCostBreakdown mode={option} />}

        <div style={{
          padding: '10px 14px',
          background: 'rgba(0, 0, 0, 0.35)',
          borderRadius: '8px',
          borderLeft: `4px solid ${themeColor}`,
          fontStyle: 'italic',
          fontSize: '0.82rem',
          lineHeight: '1.4',
          color: '#cbd5e1'
        }}>
          "{guide.fluff}"
        </div>

        <GuideSection title={t('workGuide.inputsTitle', { defaultValue: '⚙️ What Affects This Action (Inputs & Mechanics)' })} color="#38bdf8" entries={guide.inputs} />
        <GuideSection title={t('workGuide.outputsTitle', { defaultValue: '📈 Outputs & Career Impacts' })} color="#34d399" entries={guide.outputs} />
        <ShiftTierGuide job={job} />

        <div style={{
          background: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          borderRadius: '8px',
          padding: '10px 12px'
        }}>
          <h4 style={{ margin: '0 0 6px', fontSize: '0.85rem', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
            {t('workGuide.tipsTitle', { defaultValue: '💡 Tactical Strategy Tips' })}
          </h4>
          <ul style={{ margin: 0, paddingInlineStart: '18px', fontSize: '0.78rem', color: '#e2e8f0', display: 'flex', flexDirection: 'column', gap: '4px', lineHeight: '1.35' }}>
            {guide.tips.map(tip => <li key={tip}>{tip}</li>)}
          </ul>
        </div>

        <div style={{
          fontSize: '0.72rem',
          color: '#64748b',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          paddingTop: '8px',
          fontStyle: 'italic'
        }}>
          <strong>{t('workGuide.rationaleTitle', { defaultValue: 'Design Rationale:' })}</strong> {guide.rationale}
        </div>

        <button
          onClick={onClose}
          style={{
            padding: '10px',
            backgroundColor: '#334155',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            fontWeight: 'bold',
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'background-color 0.2s',
            marginTop: '4px'
          }}
          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#475569'}
          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#334155'}
        >
          ✕ {t('common.gotIt', { defaultValue: 'Got It, Back to Work' })}
        </button>
      </div>
    </div>,
    document.body
  );
}

function GuideSection({ title, color, entries }: { title: string; color: string; entries: GuideEntry[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <h4 style={{ margin: 0, fontSize: '0.88rem', color, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {title}
      </h4>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {entries.map(entry => (
          <div
            key={entry.title}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              background: 'rgba(255, 255, 255, 0.03)',
              padding: '8px 10px',
              borderRadius: '6px',
              border: '1px solid rgba(255, 255, 255, 0.06)'
            }}
          >
            <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>{entry.icon}</span>
            <div style={{ fontSize: '0.78rem' }}>
              <strong style={{ color: '#fff', display: 'block', marginBottom: '2px' }}>{entry.title}</strong>
              <span style={{ color: '#94a3b8', lineHeight: '1.35' }}>{entry.desc}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
