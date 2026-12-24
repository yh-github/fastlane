/** How a choice in a dilemma looks: its icon, colour, effects and explanation. */
import { Fragment, type ReactNode } from 'react';
import type { TFunction } from 'i18next';
import type { AppraisalDilemmaOption } from '../../../engine/gameState';
import { translateEngineText } from '../../../locales/engineText';
import { scopedTranslate } from '../../scopedTranslate';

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

const Explanation = ({ title, children }: { title: string; children: ReactNode }) => (
  <div><strong>{title}</strong> {children}</div>
);

export function describeOption(option: AppraisalDilemmaOption, hasSpace: boolean, t: TFunction): OptionDetails {
  const say = scopedTranslate(t, 'dilemmaOption');
  switch (option.type) {
    case 'initiative':
    case 'park_encounter':
    case 'arcade_encounter': return describeEncounter(option, t);
    case 'standing': return {
      icon: '⭐',
      borderColor: '#38bdf8',
      shortTag: say('standingTag', 'Standing'),
      rewardText: `+${option.depAmount || 0} 🤝${formatMentalBonus(option)}`,
      helpText: (
        <Explanation title={say('standingTitle', '⭐ Certification & Standing:')}>
          {say('standingHelp', 'Authenticating and documenting the timepiece builds employer trust (🤝 Dependability) and craft pride (🧠 Mental).')}
        </Explanation>
      )
    };
    case 'item': return describeItem(option, hasSpace, t);
    case 'skill': return {
      icon: '🔧',
      borderColor: '#f59e0b',
      shortTag: say('skillTag', 'Tech'),
      rewardText: `+${option.techSkillAmount || 0} 🔧${formatMentalBonus(option)}`,
      helpText: (
        <Explanation title={say('skillTitle', '🔧 Technical Apprenticeship:')}>
          {say('skillHelp', 'Studying intricate clockwork escapements expands Tech Skill (🔧) and mental satisfaction (🧠).')}
        </Explanation>
      )
    };
    case 'cash': return {
      icon: '💵',
      borderColor: (option.cashAmount || 0) < 0 ? '#ef4444' : '#22c55e',
      shortTag: say('cashTag', 'Cash'),
      rewardText: formatSignedDollar(option.cashAmount || 0),
      helpText: (
        <Explanation title={say('cashTitle', '💵 Immediate Cash Tip:')}>
          {say('cashHelp', 'Quick customer payout for swift mechanical adjustment and expedient service.')}
        </Explanation>
      )
    };
  }
}

const formatSignedDollar = (amount: number) => (amount < 0 ? `-$${Math.abs(amount)}` : `+$${amount}`);
const formatMentalBonus = (option: AppraisalDilemmaOption) => (option.mentalAmount ? `, +${option.mentalAmount} 🧠` : '');

function describeItem({ itemType }: AppraisalDilemmaOption, hasSpace: boolean, t: TFunction): OptionDetails {
  const say = scopedTranslate(t, 'dilemmaOption');
  const isParts = itemType === 'spare_parts';
  const look = { icon: isParts ? '⚙️' : '🏺', shortTag: isParts ? say('partsTag', 'Parts') : say('curioTag', 'Curio') };
  if (hasSpace) {
    return {
      ...look,
      borderColor: '#a855f7',
      rewardText: isParts ? say('partsReward', '1x Spare Parts') : say('curioReward', '1x Knick-Knack'),
      helpText: (
        <Explanation title={isParts ? say('partsTitle', '⚙️ Spare Parts:') : say('curioTitle', '🏺 Knick-Knack:')}>
          {say('itemHelp', 'Keep this curio in your apartment to furnish your home or use for DIY repairs.')}
        </Explanation>
      )
    };
  }
  const price = isParts ? 10 : 15;
  return {
    ...look,
    borderColor: '#f59e0b',
    rewardText: say('autoPawnReward', `Auto-Pawn (+$${price})`, { price }),
    warning: say('autoPawnWarning', '⚠️ Auto-pawn scrap cash'),
    helpText: (
      <Explanation title={say('autoPawnTitle', '⚠️ Auto-Pawn:')}>
        {say('autoPawnHelp', 'Apartment space is full! Item will be automatically pawned for immediate scrap cash.')}
      </Explanation>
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
function listEffects(option: AppraisalDilemmaOption, t: TFunction): Effect[] {
  const say = scopedTranslate(t, 'dilemmaEffect');
  const effects: Effect[] = [];
  const add = (id: EffectId, palette: Palette, chip: string, name: string, explanation: string) =>
    effects.push({ id, palette, chip, name, explanation });

  const {
    maxPhysAmount, maxMentalAmount, leadershipSkillAmount, techSkillAmount, expAmount, standingAmount, depAmount,
    cashAmount = 0, cashCost, mentalAmount = 0, socialAmount = 0, physicalAmount = 0, durabilityAmount
  } = option;

  if (maxPhysAmount) {
    add('maxPhysical', PALETTE.orange, say('maxPhysicalChip', `+${maxPhysAmount} Max 💪`, { amount: maxPhysAmount }),
      say('maxPhysicalName', `💪 Max Physical (+${maxPhysAmount})`, { amount: maxPhysAmount }),
      say('maxPhysicalHelp', 'Raises cardiovascular endurance and max physical condition cap.'));
  }
  if (maxMentalAmount) {
    add('maxMental', PALETTE.purple, say('maxMentalChip', `+${maxMentalAmount} Max 🧠`, { amount: maxMentalAmount }),
      say('maxMentalName', `🧠 Max Mental (+${maxMentalAmount})`, { amount: maxMentalAmount }),
      say('maxMentalHelp', 'Expands cognitive capacity and long-term stress resilience.'));
  }
  if (leadershipSkillAmount) {
    add('leadership', PALETTE.cyan, `+${leadershipSkillAmount} 👔`,
      say('leadershipName', `👔 Leadership (+${leadershipSkillAmount})`, { amount: leadershipSkillAmount }),
      say('leadershipHelp', 'Advances managerial competency for supervisor and manager positions.'));
  }
  if (techSkillAmount) {
    add('tech', PALETTE.emerald, `+${techSkillAmount} 🔧`,
      say('techName', `🔧 Tech Skill (+${techSkillAmount})`, { amount: techSkillAmount }),
      say('techHelp', 'Develops technical proficiency for specialist roles and DIY repairs.'));
  }
  if (expAmount) {
    add('experience', PALETTE.amber, `+${expAmount} 👌`,
      say('experienceName', `👌 Experience (+${expAmount})`, { amount: expAmount }),
      say('experienceHelp', 'Builds on-the-job mastery towards promotions.'));
  }
  if (standingAmount) {
    add('standing', PALETTE.yellow, `+${standingAmount} 🌟`,
      say('standingName', `🌟 Standing (+${standingAmount})`, { amount: standingAmount }),
      say('standingHelp', 'Local reputation at this employer, improving raise chances and employability.'));
  }
  if (depAmount) {
    add('dependability', PALETTE.blue, `+${depAmount} 🤝`,
      say('dependabilityName', `🤝 Dependability (+${depAmount})`, { amount: depAmount }),
      say('dependabilityHelp', 'Proves reliability to qualify for raises and avoid demerits.'));
  }
  if (cashAmount > 0) {
    add('cashGain', PALETTE.green, `+$${cashAmount}`,
      say('cashGainName', `💵 Cash Bounty (+$${cashAmount})`, { amount: cashAmount }),
      say('cashGainHelp', 'Immediate earnings from client efficiency and bonuses.'));
  }
  if (cashAmount < 0) {
    add('cashLoss', PALETTE.red, `-$${-cashAmount}`,
      say('cashLossName', `💸 Cash Loss (-$${-cashAmount})`, { amount: -cashAmount }),
      say('cashLossHelp', 'Extra coins or unexpected out-of-pocket expense.'));
  }
  if (cashCost) {
    add('cost', PALETTE.red, `-$${cashCost}`,
      say('costName', `💸 Cost (-$${cashCost})`, { amount: cashCost }),
      say('costHelp', 'Out-of-pocket investment for tools or materials.'));
  }
  if (mentalAmount > 0) {
    add('mentalGain', PALETTE.purple, `+${mentalAmount} 🧠`,
      say('mentalGainName', `🧠 Morale (+${mentalAmount})`, { amount: mentalAmount }),
      say('mentalGainHelp', 'Craftsmanship, ethics, and pride restore mental energy.'));
  }
  if (mentalAmount < 0) {
    add('mentalLoss', PALETTE.red, `${mentalAmount} 🧠`,
      say('mentalLossName', `🧠 Mental Drain (${mentalAmount})`, { amount: mentalAmount }),
      say('mentalLossHelp', 'Heavy workload and cognitive pressure deplete mental condition.'));
  }
  if (socialAmount > 0) {
    add('socialGain', PALETTE.indigo, `+${socialAmount} 👥`,
      say('socialGainName', `👥 Camaraderie (+${socialAmount})`, { amount: socialAmount }),
      say('socialGainHelp', 'Standing up for colleagues and collaborative teamwork builds social connection.'));
  }
  if (socialAmount < 0) {
    add('socialLoss', PALETTE.red, `${socialAmount} 👥`,
      say('socialLossName', `👥 Social Friction (${socialAmount})`, { amount: socialAmount }),
      say('socialLossHelp', 'Intense deadlines and pressure strain team relationships.'));
  }
  if (physicalAmount > 0) {
    add('physicalGain', PALETTE.orange, `+${physicalAmount} 💪`,
      say('physicalGainName', `💪 Physical Stamina (+${physicalAmount})`, { amount: physicalAmount }),
      say('physicalGainHelp', 'Active tasks and routine exertion build stamina.'));
  }
  if (physicalAmount < 0) {
    add('physicalLoss', PALETTE.red, `${physicalAmount} 💪`,
      say('physicalLossName', `💪 Physical Strain (${physicalAmount})`, { amount: physicalAmount }),
      say('physicalLossHelp', 'Strenuous labor reduces physical stamina.'));
  }
  if (durabilityAmount) {
    add('clothes', PALETTE.cyan, say('clothesChip', `${durabilityAmount} Wk Clothes 👔`, { amount: durabilityAmount }),
      say('clothesName', `👔 Clothing Wear (${durabilityAmount} wks)`, { amount: durabilityAmount }),
      say('clothesHelp', 'Durability wear on your equipped clothes.'));
  }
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

function describeEncounter(option: AppraisalDilemmaOption, t: TFunction): OptionDetails {
  const say = scopedTranslate(t, 'dilemmaOption');
  const effects = listEffects(option, t);
  const byId = new Map(effects.map(effect => [effect.id, effect]));
  const mainEffect = BORDER_PRIORITY.map(id => byId.get(id)).find(effect => effect !== undefined);
  const effectIcon = ICON_PRIORITY.find(([id]) => byId.has(id))?.[1] ?? '👌';

  return {
    icon: option.icon || (option.burnoutRisk ? '⚠️' : effectIcon),
    borderColor: (option.burnoutRisk ? PALETTE.red : mainEffect?.palette ?? PALETTE.amber).main,
    shortTag: option.title ? translateEngineText(t, option.title).split(' ')[0] : say('choiceTag', 'Choice'),
    rewardText: effects.map(effect => effect.chip).join(', ') || say('noEffects', 'Standard'),
    outcome: effects.length > 0 ? <EffectChips effects={effects} /> : undefined,
    warning: option.burnoutRisk ? say('burnoutWarning', '⚠️ High Burnout & Mistake Risk') : undefined,
    helpText: (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        {effects.map(effect => (
          <div key={effect.id} style={{ marginBottom: '4px' }}>
            <strong>{effect.name}:</strong> {effect.explanation}
          </div>
        ))}
        {option.burnoutRisk && (
          <div style={{ color: '#fca5a5', marginBottom: '4px' }}>
            <strong>{say('burnoutTitle', '⚠️ Burnout Risk:')}</strong>{' '}
            {say('burnoutHelp', 'Severe exhaustion increases the risk of mistakes during shifts.')}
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
          <bdi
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
          </bdi>
          {index < effects.length - 1 && <span style={{ display: 'none' }}>, </span>}
        </Fragment>
      ))}
    </div>
  );
}
