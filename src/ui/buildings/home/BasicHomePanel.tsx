import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CampaignBundle } from '../../../engine/dataLoader';
import type { GameRules, PlayerState } from '../../../engine/gameState';
import { formatHours } from '../../../engine/statMath';
import { useEscapeLayers } from '../../hooks/useEscapeLayers';
import { MessIcon } from '../../icons/MessIcon';
import { ApartmentFurnishings } from './ApartmentFurnishings';
import { DurableCardModal } from './DurableCardModal';
import { ActionFeedbackBanner, dockBottom, InModal, type HomePanelProps, type InspectedDurable } from './homePanel';
import { describeMealOptions, labelCannedMeal, labelFreshMeal, type HomeStatus } from './homeStatus';
import { MessDetailsPopup } from './MessDetailsPopup';
import { SpaceMessBar } from './SpaceMessBar';
import { useHomeModalLayout } from './useHomeModalLayout';
import type { HomeActions } from './wings/HomeWing';

const SECTION: CSSProperties = { background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: '6px' };

/** Greyed out when unavailable, but still clickable, so that the game explains the refusal. */
function CleaningButton({ actionTarget, color, isUnavailable, title, subtext, onClick }: {
  actionTarget: string;
  color: string;
  isUnavailable: boolean;
  title: string;
  subtext: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      data-action-target={actionTarget}
      onClick={onClick}
      style={{
        backgroundColor: isUnavailable ? '#444' : color,
        color: isUnavailable ? '#bbb' : '#fff',
        border: 'none',
        padding: '6px 10px',
        borderRadius: '4px',
        cursor: isUnavailable ? 'not-allowed' : 'pointer',
        fontWeight: 'bold',
        textAlign: 'start',
        opacity: isUnavailable ? 0.65 : 1,
        fontSize: '0.85em'
      }}
    >
      <div>{title}</div>
      <div style={{ fontSize: '11px', opacity: 0.9, marginTop: '1px', color: isUnavailable ? '#ffb3b3' : 'inherit' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>{subtext}</span>
      </div>
    </button>
  );
}

function CleaningSection({ home, rules, actions }: { home: HomeStatus; rules: GameRules; actions: HomeActions }) {
  const { t } = useTranslation();
  const { clean, service } = home;
  const cleanHours = formatHours(clean.hours);
  const serviceHours = formatHours(service.hours);
  return (
    <div style={{ ...SECTION, border: '1px solid rgba(255,255,255,0.08)' }}>
      <h4 style={{ margin: '0 0 6px 0', color: '#3498db', fontSize: '0.85em' }}>🧹 {t('homeBasic.cleaning', { defaultValue: 'Cleaning & Maintenance' })}</h4>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <CleaningButton
          actionTarget="clean"
          color="#2980b9"
          isUnavailable={clean.isDisabled}
          title={`🧹 ${rules.helpfulUI ? t('homeBasic.cleanHours', { hours: cleanHours, defaultValue: `Clean Apartment (⏳ ${cleanHours}h)` }) : t('homeRelax.cleanBasic', { defaultValue: 'Clean Apartment' })}`}
          subtext={<>{t('homeBasic.cleans', { defaultValue: 'Cleans' })} <MessIcon /> {rules.usePhysicalMentalConditions ? `(-${clean.physicalCost} 💪)` : ''}</>}
          onClick={actions.onClean}
        />
        <CleaningButton
          actionTarget="call-cleaning-service"
          color="#8e44ad"
          isUnavailable={service.isDisabled}
          title={`🧼 ${rules.helpfulUI
            ? t('homeBasic.serviceHours', { hours: serviceHours, cost: service.price, defaultValue: `Call Cleaning Service (⏳ ${serviceHours}h, $${service.price})` })
            : t('homeRelax.cleaningServiceBasic', { cost: service.price, defaultValue: `Call Cleaning Service ($${service.price})` })}`}
          subtext={<>{t('homeBasic.proCleaning', { defaultValue: 'Professional cleaning' })} (-10 <MessIcon />)</>}
          onClick={actions.onHireService}
        />
      </div>
    </div>
  );
}

function PantryPill({ player, onOpen }: { player: PlayerState; onOpen?: () => void }) {
  const { t } = useTranslation();
  const freshUnits = player.inventory?.freshFoodUnits || 0;
  const fastFoodCount = player.inventory?.fastFoodItems?.length || 0;
  const tint = freshUnits > 0 ? '46, 204, 113' : '231, 76, 60';
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', margin: '2px 0' }}>
      <button
        type="button"
        data-testid="pantry-pill-badge"
        onClick={onOpen}
        title={t('homeRelax.pantryPillTooltip', { defaultValue: 'Pantry & Food Supplies' })}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          background: `rgba(${tint}, 0.15)`,
          border: `1px solid rgba(${tint}, 0.4)`,
          color: freshUnits > 0 ? '#2ecc71' : '#ff7675',
          borderRadius: '16px',
          padding: '3px 10px',
          fontSize: '0.82rem',
          fontWeight: 'bold',
          cursor: 'pointer',
          transition: 'all 0.15s ease'
        }}
      >
        <span>🥗</span>
        <span>{freshUnits}</span>
        {fastFoodCount > 0 && (
          <span style={{ fontSize: '0.72rem', color: '#f1c40f', marginInlineStart: '2px' }}>
            🍔 {fastFoodCount}
          </span>
        )}
      </button>
    </div>
  );
}

function MealButton({ label, color, canPrepare, onClick }: { label: string; color: string; canPrepare: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={!canPrepare}
      onClick={onClick}
      style={{
        backgroundColor: canPrepare ? color : '#444',
        color: canPrepare ? '#fff' : '#bbb',
        border: 'none',
        padding: '6px 10px',
        borderRadius: '4px',
        cursor: canPrepare ? 'pointer' : 'not-allowed',
        fontWeight: 'bold',
        fontSize: '0.82em'
      }}
    >
      {label}
    </button>
  );
}

function MealPrepSection({ player, campaign, actions }: { player: PlayerState; campaign?: CampaignBundle; actions: HomeActions }) {
  const { t } = useTranslation();
  const { fresh, canned } = describeMealOptions(player, campaign);
  return (
    <div style={{ ...SECTION, border: '1px solid rgba(245, 158, 11, 0.35)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <h4 style={{ margin: 0, color: '#f59e0b', fontSize: '0.85em' }}>🍳 {t('homeBasic.kitchen', { defaultValue: 'Kitchen & Pantry' })} (🥗 {fresh.units} • 🥫 {canned.units})</h4>
        <button
          type="button"
          onClick={actions.onOpenPantry}
          style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: '#cbd5e1', borderRadius: '4px', padding: '2px 6px', fontSize: '0.72em', cursor: 'pointer' }}
        >
          {t('homeBasic.details', { defaultValue: 'Details' })}
        </button>
      </div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {fresh.units > 0 && (
          <MealButton
            label={labelFreshMeal(fresh, t)}
            color="#059669"
            canPrepare={fresh.canPrepare}
            onClick={() => actions.onAction?.({ type: 'prep_meal', mealType: fresh.method })}
          />
        )}
        {canned.units > 0 && (
          <MealButton
            label={labelCannedMeal(canned.hours, t)}
            color="#d97706"
            canPrepare={canned.canPrepare}
            onClick={() => actions.onAction?.({ type: 'prep_meal', mealType: 'canned' })}
          />
        )}
      </div>
    </div>
  );
}

function RelaxButton({ home, rules, onRelax }: { home: HomeStatus; rules?: GameRules; onRelax: () => void }) {
  const { t } = useTranslation();
  const { hours, isDisabled, relaxation, firstRelaxHappiness } = home.relax;
  const firstBonus = firstRelaxHappiness > 0 ? ` (+${firstRelaxHappiness} 😊)` : '';
  const tooltip = t('homeBasic.relaxTooltip', {
    hours: formatHours(hours),
    gain: `+${relaxation} 🛌${firstBonus}`,
    defaultValue: `Relax (${formatHours(hours)}h) +${relaxation} 🛌${firstBonus}`
  });
  return (
    <button
      data-action-target="relax"
      data-testid="btn-relax"
      onClick={onRelax}
      disabled={isDisabled}
      title={rules?.helpfulUI ? tooltip : undefined}
      style={{
        background: isDisabled ? '#333' : 'linear-gradient(180deg, #2ecc71 0%, #27ae60 100%)',
        color: isDisabled ? '#777' : '#fff',
        border: isDisabled ? '2px solid #555' : '2px solid #2ecc71',
        boxShadow: isDisabled ? 'none' : '0 4px 10px rgba(0,0,0,0.8), 0 0 10px rgba(46,204,113,0.5)',
        padding: '4px 18px',
        borderRadius: '4px',
        fontWeight: 'bold',
        fontSize: '0.92rem',
        letterSpacing: '1px',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        textTransform: 'uppercase',
        minWidth: 'auto',
        whiteSpace: 'nowrap'
      }}
    >
      {t('homeRelax.relaxBtnText', { defaultValue: 'RELAX' })}
    </button>
  );
}

/** The plain home screen of the classic campaigns: every action in one scrolling panel. */
export function BasicHomePanel({
  player, campaign, rules, economicIndex = 0, housingName, home, actions, actionFeedback, onOpenInventory
}: HomePanelProps) {
  const [showMessDetails, setShowMessDetails] = useState(false);
  const [inspectedDurable, setInspectedDurable] = useState<InspectedDurable | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const modal = useHomeModalLayout(panelRef);

  useEscapeLayers([
    { isOpen: showMessDetails, close: () => setShowMessDetails(false) },
    { isOpen: !!inspectedDurable, close: () => setInspectedDurable(null) },
  ]);

  return (
    <div
      ref={panelRef}
      className="home-basic-panel"
      style={{
        width: '100%',
        height: '100%',
        flex: '1 1 auto',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        position: 'relative',
        paddingBottom: 0
      }}
    >
      <ActionFeedbackBanner feedback={actionFeedback} />

      <div style={{ flex: '1 1 auto', height: '100%', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <SpaceMessBar space={home.space} rules={rules} variant="basic" onShowDetails={() => setShowMessDetails(true)} />
        {rules?.trackMess && <CleaningSection home={home} rules={rules} actions={actions} />}
        {/* The building window has its own pantry button */}
        {rules?.helpfulUI && !modal && <PantryPill player={player} onOpen={actions.onOpenPantry} />}
        {rules?.enableCookingSystem && <MealPrepSection player={player} campaign={campaign} actions={actions} />}
        <ApartmentFurnishings
          player={player}
          campaign={campaign}
          rules={rules}
          onInspectDurable={setInspectedDurable}
          onOpenInventory={onOpenInventory}
        />
      </div>

      <InModal modal={modal}>
        <div
          className="home-relax-bottom-dock"
          style={{
            position: 'absolute',
            bottom: dockBottom(modal),
            left: '50%',
            transform: 'translate(-50%, 50%)',
            zIndex: 60,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'auto'
          }}
        >
          <RelaxButton home={home} rules={rules} onRelax={actions.onRelax} />
        </div>
      </InModal>

      {showMessDetails && (
        <MessDetailsPopup housingName={housingName} space={home.space} onClose={() => setShowMessDetails(false)} />
      )}
      {inspectedDurable && (
        <DurableCardModal
          durable={inspectedDurable}
          player={player}
          campaign={campaign}
          rules={rules}
          economicIndex={economicIndex}
          onAction={actions.onAction}
          onOpenKitchen={() => {
            setInspectedDurable(null);
            actions.onOpenPantry?.();
          }}
          onClose={() => setInspectedDurable(null)}
        />
      )}
    </div>
  );
}
