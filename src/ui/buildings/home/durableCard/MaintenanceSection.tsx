import { useTranslation } from 'react-i18next';
import type { CampaignBundle } from '../../../../engine/dataLoader';
import type { GameRules, PlayerState } from '../../../../engine/gameState';
import type { GameAction } from '../../../../engine/actions/types';
import { calcDiySuccessChance, calcRepairmanCost, calcThrowOutMess } from '../../../../engine/actions/maintenanceActions';
import { MessIcon } from '../../../icons/MessIcon';

interface MaintenanceSectionProps {
  itemId: string;
  player?: PlayerState;
  campaign?: CampaignBundle;
  rules?: GameRules;
  economicIndex: number;
  onAction?: (action: GameAction) => void;
  onClose: () => void;
}

export function MaintenanceSection({
  itemId,
  player,
  campaign,
  rules,
  economicIndex,
  onAction,
  onClose,
}: MaintenanceSectionProps) {
  const { t } = useTranslation();

  const diyBreakdown = player
    ? calcDiySuccessChance(player, campaign, rules, undefined, itemId)
    : { baseChance: 25, techBonus: 0, electronicsBonus: 0, partsBonus: 0, complexityPenalty: 0, totalChance: 25 };
  const hasDiyHours = (player?.hoursRemaining ?? 0) >= 6;
  const curPhys = player?.physicalCondition ?? 50;
  const curMental = player?.mentalCondition ?? 50;
  const hasDiyStamina = !rules?.usePhysicalMentalConditions || (curPhys - 2 >= 1.0 && curMental - 1 >= 1.0);
  const isDiyDisabled = !player || !hasDiyHours || !hasDiyStamina || !onAction;
  const diyDisabledReason = !hasDiyHours ? 'Need 6h' : (!hasDiyStamina ? 'Exhausted' : '');

  const repairCost = calcRepairmanCost(itemId, economicIndex, campaign);
  const hasRepairHours = (player?.hoursRemaining ?? 0) >= 1;
  const hasRepairMoney = (player?.money ?? 0) >= repairCost;
  const isRepairDisabled = !player || !hasRepairHours || !hasRepairMoney || !onAction;
  const repairDisabledReason = !hasRepairHours ? 'Need 1h' : (!hasRepairMoney ? `Need $${repairCost}` : '');

  const throwMess = calcThrowOutMess(itemId, campaign);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      background: 'rgba(239, 68, 68, 0.08)',
      border: '1px solid rgba(239, 68, 68, 0.3)',
      borderRadius: '10px',
      padding: '10px 12px'
    }}>
      <div style={{
        fontSize: '0.80rem',
        fontWeight: 'bold',
        color: '#f87171',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <span>🛠️ {t('homeDurable.maintenanceTitle', { defaultValue: 'Appliance Maintenance' })}</span>
        <span style={{ fontSize: '0.70rem', color: '#fca5a5' }}>Choose option:</span>
      </div>
      <div style={{ fontSize: '0.72rem', color: '#fca5a5', lineHeight: '1.3' }}>
        {t('homeDurable.brokenDesc', { defaultValue: 'This appliance has broken down and does not function until repaired.' })}
      </div>

      {/* 1. DIY Fix */}
      <div style={{
        background: 'rgba(0,0,0,0.35)',
        borderRadius: '8px',
        padding: '8px 10px',
        border: '1px solid rgba(255,255,255,0.08)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
          <strong style={{ fontSize: '0.82rem', color: '#38bdf8' }}>🔧 DIY Fix</strong>
          <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>{rules?.helpfulUI ? '⏳ 6h | -2 💪 | -1 🧠' : '-2 💪 | -1 🧠'}</span>
        </div>
        <div style={{ fontSize: '0.72rem', color: '#85ffb5', marginBottom: '2px' }}>
          Success: <strong>{diyBreakdown.totalChance}%</strong> ({diyBreakdown.baseChance}% Base + {diyBreakdown.techBonus}% Tech + {diyBreakdown.electronicsBonus}% Electronics{diyBreakdown.partsBonus ? ` + ${diyBreakdown.partsBonus}% Parts` : ''} - {diyBreakdown.complexityPenalty} Complexity)
        </div>
        <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontStyle: 'italic', marginBottom: '6px' }}>
          Success: Restores to Used, +3 🧠, +0.5 Tech Skill • Fail: Remains broken, +0.1 Tech Skill
        </div>
        <button
          data-action-target="diy-fix"
          disabled={isDiyDisabled}
          onClick={() => {
            onAction?.({ type: 'appliance_maintenance', applianceId: itemId, option: 'diy' });
          }}
          style={{
            width: '100%',
            padding: '6px',
            borderRadius: '6px',
            border: 'none',
            background: isDiyDisabled ? '#475569' : '#0284c7',
            color: isDiyDisabled ? '#94a3b8' : '#ffffff',
            fontWeight: 'bold',
            fontSize: '0.78rem',
            cursor: isDiyDisabled ? 'not-allowed' : 'pointer',
            boxShadow: isDiyDisabled ? 'none' : '0 2px 8px rgba(2, 132, 199, 0.4)'
          }}
        >
          🔧 Attempt DIY Fix {diyDisabledReason ? `(${diyDisabledReason})` : ''}
        </button>
      </div>

      {/* 2. Call Repairman */}
      <div style={{
        background: 'rgba(0,0,0,0.35)',
        borderRadius: '8px',
        padding: '8px 10px',
        border: '1px solid rgba(255,255,255,0.08)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
          <strong style={{ fontSize: '0.82rem', color: '#c084fc' }}>📞 Call Repairman</strong>
          <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>{rules?.helpfulUI ? `⏳ 1h | $${repairCost}` : `$${repairCost}`}</span>
        </div>
        <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontStyle: 'italic', marginBottom: '6px' }}>
          Professional repair. Guaranteed fix, restores to ✨ Brand New condition.
        </div>
        <button
          data-action-target="call-repairman"
          disabled={isRepairDisabled}
          onClick={() => {
            onAction?.({ type: 'appliance_maintenance', applianceId: itemId, option: 'repairman' });
          }}
          style={{
            width: '100%',
            padding: '6px',
            borderRadius: '6px',
            border: 'none',
            background: isRepairDisabled ? '#475569' : '#9333ea',
            color: isRepairDisabled ? '#94a3b8' : '#ffffff',
            fontWeight: 'bold',
            fontSize: '0.78rem',
            cursor: isRepairDisabled ? 'not-allowed' : 'pointer',
            boxShadow: isRepairDisabled ? 'none' : '0 2px 8px rgba(147, 51, 234, 0.4)'
          }}
        >
          📞 Hire Repairman (${repairCost}) {repairDisabledReason ? `(${repairDisabledReason})` : ''}
        </button>
      </div>

      {/* 3. Throw Out */}
      <div style={{
        background: 'rgba(0,0,0,0.35)',
        borderRadius: '8px',
        padding: '8px 10px',
        border: '1px solid rgba(255,255,255,0.08)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
          <strong style={{ fontSize: '0.82rem', color: '#f87171' }}>🗑️ Throw Out</strong>
          <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>{rules?.helpfulUI ? '⏳ 0h | Free' : 'Free'}</span>
        </div>
        <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontStyle: 'italic', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '3px', flexWrap: 'wrap' }}>
          <span>Discards appliance permanently. Leaves +{throwMess}</span>
          <MessIcon />
          <span>in apartment.</span>
        </div>
        <button
          data-action-target="throw-out-appliance"
          disabled={!onAction}
          onClick={() => {
            onAction?.({ type: 'appliance_maintenance', applianceId: itemId, option: 'throw_out' });
            onClose();
          }}
          style={{
            width: '100%',
            padding: '6px',
            borderRadius: '6px',
            border: 'none',
            background: '#dc2626',
            color: '#ffffff',
            fontWeight: 'bold',
            fontSize: '0.78rem',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(220, 38, 38, 0.4)'
          }}
        >
          🗑️ Throw Out (+{throwMess} Mess)
        </button>
      </div>
    </div>
  );
}
