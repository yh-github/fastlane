/** How a choice in a dilemma looks: its icon, colour, effects and explanation. */
import { Fragment, type ReactNode } from 'react';
import type { AppraisalDilemmaOption } from '../../../engine/gameState';

export interface OptionDetails {
  icon: string;
  borderColor: string;
  /** The effects as plain text. */
  rewardText: string;
  /** The effects as coloured chips; plain text is shown when missing. */
  outcome?: ReactNode;
  shortTag: string;
  warning?: string;
  helpText: ReactNode;
}

export function describeOption(option: AppraisalDilemmaOption, hasSpace: boolean): OptionDetails {
  switch (option.type) {
    case 'initiative':
    case 'park_encounter':
    case 'arcade_encounter': return describeEncounter(option);
    case 'standing': return {
      icon: '⭐',
      borderColor: '#38bdf8',
      shortTag: 'Standing',
      rewardText: `+${option.depAmount || 0} 🤝${formatMentalBonus(option)}`,
      helpText: (
        <div>
          <strong>⭐ Certification & Standing:</strong> Authenticating and documenting the timepiece builds employer trust (🤝 Dependability) and craft pride (🧠 Mental).
        </div>
      )
    };
    case 'item': return describeItem(option, hasSpace);
    case 'skill': return {
      icon: '🔧',
      borderColor: '#f59e0b',
      shortTag: 'Tech',
      rewardText: `+${option.techSkillAmount || 0} 🔧${formatMentalBonus(option)}`,
      helpText: (
        <div>
          <strong>🔧 Technical Apprenticeship:</strong> Studying intricate clockwork escapements expands Tech Skill (🔧) and mental satisfaction (🧠).
        </div>
      )
    };
    case 'cash': return {
      icon: '💵',
      borderColor: (option.cashAmount || 0) < 0 ? '#ef4444' : '#22c55e',
      shortTag: 'Cash',
      rewardText: formatSignedDollar(option.cashAmount || 0),
      helpText: (
        <div>
          <strong>💵 Immediate Cash Tip:</strong> Quick customer payout for swift mechanical adjustment and expedient service.
        </div>
      )
    };
  }
}

const formatSignedDollar = (amount: number) => (amount < 0 ? `-$${Math.abs(amount)}` : `+$${amount}`);
const formatMentalBonus = (option: AppraisalDilemmaOption) => (option.mentalAmount ? `, +${option.mentalAmount} 🧠` : '');

function describeItem({ itemType }: AppraisalDilemmaOption, hasSpace: boolean): OptionDetails {
  const isParts = itemType === 'spare_parts';
  const look = { icon: isParts ? '⚙️' : '🏺', shortTag: isParts ? 'Parts' : 'Curio' };
  if (hasSpace) {
    return {
      ...look,
      borderColor: '#a855f7',
      rewardText: isParts ? '1x Spare Parts' : '1x Knick-Knack',
      helpText: (
        <div>
          <strong>{isParts ? '⚙️ Spare Parts' : '🏺 Knick-Knack'}:</strong> Keep this curio in your apartment to furnish your home or use for DIY repairs.
        </div>
      )
    };
  }
  return {
    ...look,
    borderColor: '#f59e0b',
    rewardText: isParts ? 'Auto-Pawn (+$10)' : 'Auto-Pawn (+$15)',
    warning: '⚠️ Auto-pawn scrap cash',
    helpText: (
      <div>
        <strong>⚠️ Auto-Pawn:</strong> Apartment space is full! Item will be automatically pawned for immediate scrap cash.
      </div>
    )
  };
}

// ── Encounters: options with any mix of effects ─────────────────────────────

interface Palette { main: string; background: string; text: string }

const PALETTE = {
  orange: { main: '#f97316', background: 'rgba(249, 115, 22, 0.2)', text: '#ffedd5' },
  purple: { main: '#a855f7', background: 'rgba(168, 85, 247, 0.2)', text: '#f3e8ff' },
  cyan: { main: '#38bdf8', background: 'rgba(56, 189, 248, 0.2)', text: '#e0f2fe' },
  emerald: { main: '#10b981', background: 'rgba(16, 185, 129, 0.2)', text: '#d1fae5' },
  amber: { main: '#f59e0b', background: 'rgba(245, 158, 11, 0.2)', text: '#fef3c7' },
  yellow: { main: '#facc15', background: 'rgba(250, 204, 21, 0.2)', text: '#fef08a' },
  blue: { main: '#0ea5e9', background: 'rgba(14, 165, 233, 0.2)', text: '#e0f2fe' },
  green: { main: '#22c55e', background: 'rgba(34, 197, 94, 0.2)', text: '#bbf7d0' },
  indigo: { main: '#6366f1', background: 'rgba(99, 102, 241, 0.2)', text: '#e0e7ff' },
  red: { main: '#ef4444', background: 'rgba(239, 68, 68, 0.2)', text: '#fecaca' },
} satisfies Record<string, Palette>;

type EffectId =
  | 'maxPhysical' | 'maxMental' | 'leadership' | 'tech' | 'experience' | 'standing' | 'dependability'
  | 'cashGain' | 'cashLoss' | 'cost' | 'mentalGain' | 'mentalLoss' | 'socialGain' | 'socialLoss'
  | 'physicalGain' | 'physicalLoss' | 'clothes';

interface Effect { id: EffectId; chip: string; palette: Palette; name: string; explanation: string }

/** Every effect of the option, in the order the chips are shown. */
function listEffects(option: AppraisalDilemmaOption): Effect[] {
  const effects: Effect[] = [];
  const add = (id: EffectId, palette: Palette, chip: string, name: string, explanation: string) =>
    effects.push({ id, palette, chip, name, explanation });

  const {
    maxPhysAmount, maxMentalAmount, leadershipSkillAmount, techSkillAmount, expAmount, standingAmount, depAmount,
    cashAmount = 0, cashCost, mentalAmount = 0, socialAmount = 0, physicalAmount = 0, durabilityAmount
  } = option;

  if (maxPhysAmount) add('maxPhysical', PALETTE.orange, `+${maxPhysAmount} Max 💪`, `💪 Max Physical (+${maxPhysAmount})`, 'Raises cardiovascular endurance and max physical condition cap.');
  if (maxMentalAmount) add('maxMental', PALETTE.purple, `+${maxMentalAmount} Max 🧠`, `🧠 Max Mental (+${maxMentalAmount})`, 'Expands cognitive capacity and long-term stress resilience.');
  if (leadershipSkillAmount) add('leadership', PALETTE.cyan, `+${leadershipSkillAmount} 👔`, `👔 Leadership (+${leadershipSkillAmount})`, 'Advances managerial competency for supervisor and manager positions.');
  if (techSkillAmount) add('tech', PALETTE.emerald, `+${techSkillAmount} 🔧`, `🔧 Tech Skill (+${techSkillAmount})`, 'Develops technical proficiency for specialist roles and DIY repairs.');
  if (expAmount) add('experience', PALETTE.amber, `+${expAmount} 👌`, `👌 Experience (+${expAmount})`, 'Builds on-the-job mastery towards promotions.');
  if (standingAmount) add('standing', PALETTE.yellow, `+${standingAmount} 🌟`, `🌟 Standing (+${standingAmount})`, 'Local reputation at this employer, improving raise chances and employability.');
  if (depAmount) add('dependability', PALETTE.blue, `+${depAmount} 🤝`, `🤝 Dependability (+${depAmount})`, 'Proves reliability to qualify for raises and avoid demerits.');
  if (cashAmount > 0) add('cashGain', PALETTE.green, `+$${cashAmount}`, `💵 Cash Bounty (+$${cashAmount})`, 'Immediate earnings from client efficiency and bonuses.');
  if (cashAmount < 0) add('cashLoss', PALETTE.red, `-$${-cashAmount}`, `💸 Cash Loss (-$${-cashAmount})`, 'Extra coins or unexpected out-of-pocket expense.');
  if (cashCost) add('cost', PALETTE.red, `-$${cashCost}`, `💸 Cost (-$${cashCost})`, 'Out-of-pocket investment for tools or materials.');
  if (mentalAmount > 0) add('mentalGain', PALETTE.purple, `+${mentalAmount} 🧠`, `🧠 Morale (+${mentalAmount})`, 'Craftsmanship, ethics, and pride restore mental energy.');
  if (mentalAmount < 0) add('mentalLoss', PALETTE.red, `${mentalAmount} 🧠`, `🧠 Mental Drain (${mentalAmount})`, 'Heavy workload and cognitive pressure deplete mental condition.');
  if (socialAmount > 0) add('socialGain', PALETTE.indigo, `+${socialAmount} 👥`, `👥 Camaraderie (+${socialAmount})`, 'Standing up for colleagues and collaborative teamwork builds social connection.');
  if (socialAmount < 0) add('socialLoss', PALETTE.red, `${socialAmount} 👥`, `👥 Social Friction (${socialAmount})`, 'Intense deadlines and pressure strain team relationships.');
  if (physicalAmount > 0) add('physicalGain', PALETTE.orange, `+${physicalAmount} 💪`, `💪 Physical Stamina (+${physicalAmount})`, 'Active tasks and routine exertion build stamina.');
  if (physicalAmount < 0) add('physicalLoss', PALETTE.red, `${physicalAmount} 💪`, `💪 Physical Strain (${physicalAmount})`, 'Strenuous labor reduces physical stamina.');
  if (durabilityAmount) add('clothes', PALETTE.cyan, `${durabilityAmount} Wk Clothes 👔`, `👔 Clothing Wear (${durabilityAmount} wks)`, 'Durability wear on your equipped clothes.');
  return effects;
}

/** The effect that gives the card its colour, most telling first. */
const BORDER_PRIORITY: EffectId[] = [
  'cashLoss', 'maxPhysical', 'maxMental', 'leadership', 'tech', 'standing', 'mentalGain', 'socialGain', 'cashGain', 'mentalLoss'
];

/** The effect that gives the card its icon when it has none of its own. */
const ICON_PRIORITY: Array<[EffectId, string]> = [
  ['maxPhysical', '💪'], ['maxMental', '🧠'], ['leadership', '👔'], ['tech', '🔧'], ['standing', '🌟'],
  ['cashGain', '💵'], ['cashLoss', '💵'], ['mentalGain', '🧠'], ['socialGain', '👥']
];

function describeEncounter(option: AppraisalDilemmaOption): OptionDetails {
  const effects = listEffects(option);
  const byId = new Map(effects.map(effect => [effect.id, effect]));
  const mainEffect = BORDER_PRIORITY.map(id => byId.get(id)).find(effect => effect !== undefined);
  const effectIcon = ICON_PRIORITY.find(([id]) => byId.has(id))?.[1] ?? '👌';

  return {
    icon: option.icon || (option.burnoutRisk ? '⚠️' : effectIcon),
    borderColor: (option.burnoutRisk ? PALETTE.red : mainEffect?.palette ?? PALETTE.amber).main,
    shortTag: option.title ? option.title.split(' ')[0] : 'Choice',
    rewardText: effects.map(effect => effect.chip).join(', ') || 'Standard',
    outcome: effects.length > 0 ? <EffectChips effects={effects} /> : undefined,
    warning: option.burnoutRisk ? '⚠️ High Burnout & Mistake Risk' : undefined,
    helpText: (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        {effects.map(effect => (
          <div key={effect.id} style={{ marginBottom: '4px' }}>
            <strong>{effect.name}:</strong> {effect.explanation}
          </div>
        ))}
        {option.burnoutRisk && (
          <div style={{ color: '#fca5a5', marginBottom: '4px' }}>
            <strong>⚠️ Burnout Risk:</strong> Severe exhaustion increases the risk of mistakes during shifts.
          </div>
        )}
      </div>
    )
  };
}

function EffectChips({ effects }: { effects: Effect[] }) {
  return (
    <div
      className="initiative-modifiers-chips"
      style={{ display: 'flex', flexWrap: 'wrap', gap: '3px 5px', justifyContent: 'center', alignItems: 'center' }}
    >
      {effects.map(({ id, chip, palette }, index) => (
        <Fragment key={id}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '2px 6px',
              borderRadius: '5px',
              fontSize: '0.78rem',
              fontWeight: 'bold',
              backgroundColor: palette.background,
              border: `1px solid ${palette.main}`,
              color: palette.text,
              whiteSpace: 'nowrap'
            }}
          >
            {chip}
          </span>
          {index < effects.length - 1 && <span style={{ display: 'none' }}>, </span>}
        </Fragment>
      ))}
    </div>
  );
}
