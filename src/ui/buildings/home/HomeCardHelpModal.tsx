import React from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { GameRules } from '../../../engine/gameState';
import { formatHours } from '../../../engine/statMath';
import { MessIcon } from '../../icons/MessIcon';
import { scopedTranslate } from '../../scopedTranslate';
import type { HomeStatus } from './homeStatus';

export type HomeActionType = 'relax' | 'host' | 'clean' | 'service' | 'pantry';

export interface HomeCardHelpModalProps {
  action: HomeActionType;
  onClose: () => void;
  rules?: GameRules;
  home: HomeStatus;
}

interface SectionItem {
  icon: React.ReactNode;
  title: string;
  desc: string;
}

export const HomeCardHelpModal: React.FC<HomeCardHelpModalProps> = ({
  action,
  onClose,
  rules,
  home
}) => {
  const { t } = useTranslation();
  const { relax, host, clean, service, coldStorage: { hasFridge, hasFreezer, capacity } } = home;

  const h = scopedTranslate(t, 'homeHelp');

  let title = '';
  let icon = '🛋️';
  let badge = '';
  let themeColor = '#10b981';
  let glowColor = 'rgba(16, 185, 129, 0.4)';
  let fluff = '';
  let rationale = '';
  const inputs: SectionItem[] = [];
  const outputs: SectionItem[] = [];
  const tips: string[] = [];

  switch (action) {
    case 'relax':
      title = t('homeRelax.relaxTitle', { defaultValue: 'Relax & Recharge' });
      icon = '🛌';
      badge = h('leisure', 'LEISURE');
      themeColor = '#34d399';
      glowColor = 'rgba(52, 211, 153, 0.4)';
      fluff = h('relaxFluff', '"Sink into your favorite armchair, kick off your shoes, and let the city\'s grind melt away. A quiet evening restores your vitality."');
      rationale = h('relaxWhy', 'Spending dedicated downtime at home replenishes essential physical energy and mental clarity needed to avoid exhaustion and career burnout.');
      inputs.push({
        icon: '⏳',
        title: h('time', 'Time Investment'),
        desc: h('relaxHours', `${formatHours(relax.hours)} hours of your week`, { hours: formatHours(relax.hours) })
      });
      if (rules?.usePhysicalMentalConditions) {
        inputs.push({
          icon: relax.isFed ? '🥗' : '⚠️',
          title: relax.isFed ? h('fed', 'Pantry Sustenance') : h('starving', 'Pantry Depleted (Starving)'),
          desc: relax.isFed
            ? h('fedDesc', 'Food available in your pantry provides full recovery nutrients.')
            : h('starvingDesc', `Without food, you still recover condition (+${relax.physical} Physical, +${relax.mental} Mental), but suffer -1 to maximum permanent stats!`, { physical: relax.physical, mental: relax.mental })
        });
        outputs.push({
          icon: '💪',
          title: h('physical', 'Physical Vitality'),
          desc: relax.maxPhysical > 0
            ? h('maxPhysicalDesc', `+${relax.maxPhysical} Max Physical (at full Physical, Relax expands your Max Physical cap instead of current Physical; relax again to fill it)`, { amount: relax.maxPhysical })
            : relax.isAtFullPhysical
              ? h('physicalFull', 'Physical Condition is already at the global maximum cap.')
              : h('physicalDesc', `+${relax.physical} Physical Condition recovered`, { amount: relax.physical })
        });
        outputs.push({
          icon: '🧠',
          title: h('mental', 'Mental Clarity'),
          desc: h('mentalDesc', `+${relax.mental} Mental Condition restored`, { amount: relax.mental })
        });
        if (rules?.trackMess && relax.mess > 0) {
          outputs.push({
            icon: <MessIcon />,
            title: h('mess', 'Apartment Mess'),
            desc: h('messDesc', `+${relax.mess} Mess generated from spending time living at home`, { amount: relax.mess })
          });
        }
      } else {
        outputs.push({
          icon: '😊',
          title: h('happiness', 'Happiness Boost'),
          desc: h('happinessDesc', 'Increases personal happiness and relaxation score.')
        });
      }
      tips.push(h('relaxTip1', 'Ensure your pantry is stocked before relaxing so you do not suffer starvation penalties.'));
      if (rules?.usePhysicalMentalConditions) {
        tips.push(h('relaxTip2', 'Relaxing while fed at full Physical raises Max Physical (by half normal Physical recovery, up to the global cap) instead of current Physical; relax a second time to fill the new capacity.'));
      }
      tips.push(h('relaxTip3', 'Appliances like TV, Stereo, Microwave, and Hot Tub improve relaxation gains.'));
      break;

    case 'host': {
      title = t('homeRelax.socializeTitle', { defaultValue: 'Host a Gathering' });
      icon = '🎉';
      badge = h('hospitality', 'HOSPITALITY');
      themeColor = '#38bdf8';
      glowColor = 'rgba(56, 189, 248, 0.4)';
      fluff = h('hostFluff', '"Invite friends and colleagues over for lively banter, drinks, and good times. Genuine hospitality elevates your social standing, but leaves dishes and clutter in its wake!"');
      rationale = h('hostWhy', 'Hosting gatherings is the fastest route to boosting your social score and professional networking, though it demands cash for refreshments and cleanup effort afterwards.');
      if (!host) break;
      const { timeCost, minCashNeeded: minCash, maxCashNeeded: maxCash, minReward, maxReward } = host;
      inputs.push({
        icon: '⏳',
        title: h('time', 'Time Investment'),
        desc: h('hostHours', `${timeCost} hours hosting guests`, { hours: timeCost })
      });
      inputs.push({
        icon: '💵',
        title: h('hostCost', 'Hospitality Expenses'),
        desc: minCash === maxCash
          ? h('hostCostFixed', `$${minCash} for food and drinks`, { cost: minCash })
          : h('hostCostRange', `$${minCash}–$${maxCash} depending on guest count and furnishings`, { min: minCash, max: maxCash })
      });
      outputs.push({
        icon: '👥',
        title: h('social', 'Social Standing'),
        desc: h('socialDesc', `+${minReward}..+${maxReward} Social bonus points`, { min: minReward, max: maxReward })
      });
      outputs.push({
        icon: '💪',
        title: h('hostFatigue', 'Hosting Fatigue'),
        desc: h('hostFatigueDesc', '-1 Physical Condition from entertaining and running the gathering')
      });
      outputs.push({
        icon: <MessIcon />,
        title: h('hostMess', 'Post-Party Mess'),
        desc: h('hostMessDesc', 'Generates significant clutter and dishes that will need cleaning')
      });
      tips.push(h('hostTip1', 'Higher apartment space allows more guests, yielding larger social gains.'));
      tips.push(h('hostTip2', 'Ensure you have enough cash to cover refreshments before hosting.'));
      break;
    }

    case 'clean':
      title = t('homeRelax.cleanTitle', { defaultValue: 'Clean Apartment' });
      icon = '🧹';
      badge = h('chore', 'CHORE');
      themeColor = '#0284c7';
      glowColor = 'rgba(2, 132, 199, 0.4)';
      fluff = h('cleanFluff', '"Roll up your sleeves, grab the broom, and sweep away dust and clutter. Hard work, but nothing beats a spotless home."');
      rationale = h('cleanWhy', 'Manually cleaning reduces your apartment mess score without costing money, preventing negative lifestyle decay and pests.');
      inputs.push({
        icon: '⏳',
        title: h('time', 'Time Investment'),
        desc: h('cleanHours', `${formatHours(clean.hours)} hours of manual sweeping and scrubbing`, { hours: formatHours(clean.hours) })
      });
      if (clean.physicalCost > 0) {
        inputs.push({
          icon: '💪',
          title: h('effort', 'Physical Effort'),
          desc: h('effortDesc', `-${clean.physicalCost} Physical Condition from labor`, { amount: clean.physicalCost })
        });
      }
      outputs.push({
        icon: <MessIcon />,
        title: h('cleanMess', 'Mess Reduction (2 to 6)'),
        desc: h('cleanMessDesc', 'Cleans 2 to 6 units of accumulated apartment clutter and dirty dishes.')
      });
      tips.push(h('cleanTip1', 'Clean regularly to avoid pest infestations and moving penalty fees.'));
      tips.push(h('cleanTip2', 'If low on stamina, consider hiring a cleaning service instead.'));
      break;

    case 'service':
      title = t('homeRelax.cleaningServiceBasic', { cost: service.price, defaultValue: `Cleaning Service ($${service.price})` });
      icon = '✨';
      badge = h('service', 'PROFESSIONAL SERVICE');
      themeColor = '#c084fc';
      glowColor = 'rgba(192, 132, 252, 0.4)';
      fluff = h('serviceFluff', '"Hire professional cleaners to take care of the heavy lifting. They\'ll leave your apartment sparkling clean without you breaking a sweat."');
      rationale = h('serviceWhy', 'Hiring a service removes 10 units of accumulated apartment mess with minimal time cost (1 hour) and zero physical exertion.');
      inputs.push({
        icon: '💵',
        title: h('serviceFee', 'Service Fee'),
        desc: h('serviceFeeDesc', `$${service.price} cash paid to the cleaning crew`, { cost: service.price })
      });
      inputs.push({
        icon: '⏳',
        title: h('serviceTime', 'Quick Coordination'),
        desc: h('serviceTimeDesc', `${service.hours} hour to let them in and inspect`, { hours: service.hours })
      });
      outputs.push({
        icon: <MessIcon />,
        title: h('serviceMess', '10 Mess Reduction'),
        desc: h('serviceMessDesc', 'Removes 10 units of accumulated apartment mess.')
      });
      tips.push(h('serviceTip1', 'Best utilized when mess has accumulated or when you are too tired for manual cleaning.'));
      tips.push(h('serviceTip2', 'Saves physical stamina when you are too tired for manual cleaning.'));
      break;

    case 'pantry':
      title = t('homeRelax.pantryCardTitle', { defaultValue: 'Pantry & Food Supplies' });
      icon = '🥫';
      badge = h('food', 'FOOD & COLD STORAGE');
      themeColor = '#f59e0b';
      glowColor = 'rgba(245, 158, 11, 0.4)';
      fluff = h('pantryFluff', '"A well-stocked pantry is essential. Proper cold storage shields fresh ingredients from spoiling between turns."');
      rationale = h('pantryWhy', 'Maintaining food reserves prevents starvation damage when turns end or when resting at home.');
      inputs.push({
        icon: '🧊',
        title: h('coldStorage', 'Cold Storage Equipment'),
        desc: hasFridge && hasFreezer
          ? h('fridgeAndFreezer', `Refrigerator + Freezer (Keeps up to ${capacity} fresh food)`, { count: capacity })
          : hasFridge
            ? h('fridgeOnly', `Refrigerator active (Keeps up to ${capacity} fresh food)`, { count: capacity })
            : capacity > 0
              ? h('freezerOnly', `Standalone Freezer (Stores ${capacity} frozen food, +thaw time)`, { count: capacity })
              : h('noColdStorage', 'No working cold storage (Fresh food spoils at turn end!)')
      });
      outputs.push({
        icon: '🥗',
        title: h('freshFood', 'Fresh Food'),
        desc: h('freshFoodDesc', 'Purchased at Black\'s Market. Best nutrition, but requires refrigeration.')
      });
      outputs.push({
        icon: '🥫',
        title: h('cannedFood', 'Canned Food'),
        desc: h('cannedFoodDesc', 'Purchased at Z-Mart / Black\'s. Shelf-stable emergency reserves.')
      });
      tips.push(h('pantryTip1', 'Buy a refrigerator at Socket City or Z-Mart to keep fresh groceries fresh.'));
      tips.push(h('pantryTip2', 'Keep a few cans of emergency food in case you run out of time to shop.'));
      break;
  }

  const modalContent = (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(8px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '520px',
          maxHeight: '90vh',
          backgroundColor: '#0a0d14',
          border: `1.5px solid ${themeColor}`,
          borderRadius: '14px',
          boxShadow: `0 0 35px ${glowColor}, 0 20px 40px rgba(0,0,0,0.9)`,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'fadeIn 0.2s ease-out'
        }}
      >
        {/* Header Bar */}
        <div style={{
          padding: '14px 18px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          background: 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.01) 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.6rem', filter: `drop-shadow(0 0 8px ${themeColor})` }}>{icon}</span>
            <div>
              <div style={{
                fontSize: '0.65rem',
                fontWeight: 800,
                color: themeColor,
                letterSpacing: '0.1em',
                textTransform: 'uppercase'
              }}>
                {badge}
              </div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#fff', fontWeight: 700 }}>
                {title}
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t('common.close', { defaultValue: 'Close' })}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: '#cbd5e1',
              borderRadius: '50%',
              width: '28px',
              height: '28px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              fontSize: '14px',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.4)';
              e.currentTarget.style.color = '#fff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
              e.currentTarget.style.color = '#cbd5e1';
            }}
          >
            ✕
          </button>
        </div>

        {/* Scrollable Content */}
        <div style={{ padding: '16px 18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Flavor Text / Narrative */}
          <div style={{
            padding: '10px 14px',
            borderRadius: '8px',
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            borderLeft: `3px solid ${themeColor}`,
            fontSize: '0.84rem',
            lineHeight: 1.45,
            color: '#cbd5e1',
            fontStyle: 'italic'
          }}>
            {fluff}
          </div>

          {/* Mechanic Rationale */}
          <div style={{ fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.4 }}>
            <strong style={{ color: '#e2e8f0' }}>{h('why', 'Why this action matters:')} </strong>
            {rationale}
          </div>

          {/* Two-Column Grid: Inputs & Outputs */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {/* Inputs / Costs */}
            <div style={{
              background: 'rgba(0, 0, 0, 0.4)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#f87171', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                {h('costs', 'Requirements & Costs')}
              </div>
              {inputs.map((inp, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '6px', fontSize: '0.78rem' }}>
                  <span>{inp.icon}</span>
                  <div>
                    <div style={{ color: '#f1f5f9', fontWeight: 600 }}>{inp.title}</div>
                    <div style={{ color: '#94a3b8', fontSize: '0.74rem' }}>{inp.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Outputs / Benefits */}
            <div style={{
              background: 'rgba(0, 0, 0, 0.4)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#34d399', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                {h('rewards', 'Outcomes & Rewards')}
              </div>
              {outputs.map((out, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '6px', fontSize: '0.78rem' }}>
                  <span>{out.icon}</span>
                  <div>
                    <div style={{ color: '#f1f5f9', fontWeight: 600 }}>{out.title}</div>
                    <div style={{ color: '#94a3b8', fontSize: '0.74rem' }}>{out.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Strategy Tips */}
          {tips.length > 0 && (
            <div style={{
              background: 'rgba(56, 189, 248, 0.06)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              borderRadius: '8px',
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#38bdf8', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                💡 {h('tips', 'Strategy Tips')}
              </div>
              {tips.map((tip, idx) => (
                <div key={idx} style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'flex', gap: '6px' }}>
                  <span style={{ color: '#38bdf8' }}>•</span>
                  <span>{tip}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '10px 18px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'rgba(0, 0, 0, 0.4)',
          display: 'flex',
          justifyContent: 'flex-end',
          flexShrink: 0
        }}>
          <button
            onClick={onClose}
            style={{
              padding: '6px 16px',
              background: themeColor,
              color: '#000',
              fontWeight: 700,
              fontSize: '0.82rem',
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              boxShadow: `0 2px 8px ${glowColor}`
            }}
          >
            {t('common.gotIt', { defaultValue: 'Got It' })}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
