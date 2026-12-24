import { useTranslation } from 'react-i18next';
import type { CampaignBundle } from '../../../../engine/dataLoader';
import { type GameRules, type PlayerState, calcCurioScaledLifestyle } from '../../../../engine/gameState';
import type { GameAction } from '../../../../engine/actions/types';
import { scopedTranslate } from '../../../scopedTranslate';

export function SparePartsSection({
  player,
  rules,
  onAction,
  onClose,
}: {
  player?: PlayerState;
  rules?: GameRules;
  onAction?: (action: GameAction) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'homeDurable');

  if ((player?.inventory.spareParts || 0) <= 0) {
    return (
      <div style={{
        padding: '6px 10px',
        background: 'rgba(255, 255, 255, 0.03)',
        borderRadius: '6px',
        border: '1px dashed rgba(255, 255, 255, 0.1)',
        fontSize: '0.72rem',
        color: '#777',
        textAlign: 'center',
        fontStyle: 'italic'
      }}>
        {say('noParts', 'No spare parts in inventory. Find them rummaging at the Pawn Shop.')}
      </div>
    );
  }

  const hasTinkerHours = (player?.hoursRemaining ?? 0) >= 3;
  const isTinkerDisabled = !player || !hasTinkerHours || !onAction;
  const skillPart = rules?.useSkills ? `${say('techSkill', '+0.1 Tech Skill')} • ` : '';
  const moodPart = rules?.usePhysicalMentalConditions ? '+1 🧠' : '+1 😊';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
      <div style={{
        background: 'rgba(14, 165, 233, 0.1)',
        border: '1px solid rgba(56, 189, 248, 0.35)',
        borderRadius: '8px',
        padding: '8px 10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: '0.82rem', color: '#38bdf8' }}>
            🔧 {t('homeDurable.tinkerTitle', { defaultValue: 'Tinker with Parts' })}
          </strong>
          <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>⏳ 3h</span>
        </div>
        <div style={{ fontSize: '0.72rem', color: '#85ffb5' }}>
          {skillPart}{moodPart} • {say('gizmo', '+1 Gizmo (Curio)')}
        </div>
        <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontStyle: 'italic' }}>
          {t('homeDurable.tinkerDesc', { defaultValue: 'Consumes 1 Box of Spare Parts to assemble a handmade gizmo curio.' })}
        </div>
        <button
          type="button"
          data-testid="btn-tinker-spare-parts"
          data-action-target="tinker-spare-parts"
          disabled={isTinkerDisabled}
          onClick={() => {
            onAction?.({ type: 'tinker_spare_parts' });
            onClose();
          }}
          style={{
            width: '100%',
            padding: '8px 12px',
            backgroundColor: isTinkerDisabled ? '#475569' : '#0284c7',
            color: isTinkerDisabled ? '#94a3b8' : '#ffffff',
            border: 'none',
            borderRadius: '8px',
            fontWeight: 'bold',
            fontSize: '0.82rem',
            cursor: isTinkerDisabled ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            boxShadow: isTinkerDisabled ? 'none' : '0 2px 8px rgba(2, 132, 199, 0.4)'
          }}
        >
          🔧 {t('homeDurable.tinkerBtn', { defaultValue: 'Tinker' })} {!hasTinkerHours ? `(${t('storeFront.needHours', { hours: 3, defaultValue: 'Need 3h' })})` : ''}
        </button>
      </div>

      <button
        type="button"
        data-testid="btn-discard-spare-parts"
        onClick={() => {
          onAction?.({ type: 'discard_inventory_item', itemType: 'spare_parts', count: 1 });
          onClose();
        }}
        style={{
          width: '100%',
          padding: '9px 12px',
          backgroundColor: '#dc2626',
          color: '#ffffff',
          border: 'none',
          borderRadius: '8px',
          fontWeight: 'bold',
          fontSize: '0.82rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          boxShadow: '0 2px 8px rgba(220, 38, 38, 0.4)'
        }}
      >
        🗑️ {say('discardParts', 'Throw Away 1 Box of Parts (Frees 2 Space)')}
      </button>
    </div>
  );
}

export function CurioSection({
  knickKnacks,
  uninspectedKnickKnacks,
  campaign,
  onAction,
  onClose,
}: {
  knickKnacks: number;
  uninspectedKnickKnacks: number;
  campaign?: CampaignBundle;
  onAction?: (action: GameAction) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const say = scopedTranslate(t, 'homeDurable');
  const lifestyle = calcCurioScaledLifestyle(knickKnacks, campaign);
  const totalCurios = knickKnacks + uninspectedKnickKnacks;
  if (totalCurios <= 0) {
    return (
      <div style={{
        padding: '6px 10px',
        background: 'rgba(255, 255, 255, 0.03)',
        borderRadius: '6px',
        border: '1px dashed rgba(255, 255, 255, 0.1)',
        fontSize: '0.72rem',
        color: '#777',
        textAlign: 'center',
        fontStyle: 'italic'
      }}>
        {say('noCurios', 'No curios in inventory. Find them rummaging at the Pawn Shop.')}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      <button
        data-testid="btn-discard-knick-knacks"
        onClick={() => {
          onAction?.({ type: 'discard_inventory_item', itemType: 'knick_knacks', count: 1 });
          onClose();
        }}
        style={{
          width: '100%',
          padding: '9px 12px',
          backgroundColor: '#dc2626',
          color: '#ffffff',
          border: 'none',
          borderRadius: '8px',
          fontWeight: 'bold',
          fontSize: '0.82rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          boxShadow: '0 2px 8px rgba(220, 38, 38, 0.4)'
        }}
      >
        🗑️ {say('discardCurio', 'Throw Away 1 Curio (Frees 2 Space)')}
      </button>
      <div style={{ fontSize: '0.70rem', color: '#94a3b8', textAlign: 'center', lineHeight: '1.3' }}>
        {knickKnacks > 0 && <span>• {say('curiosShown', `${knickKnacks} on display shelf (+${lifestyle} Lifestyle)`, { count: knickKnacks, lifestyle })} </span>}
        {uninspectedKnickKnacks > 0 && <span style={{ color: '#38bdf8' }}>• {say('curiosPending', `${uninspectedKnickKnacks} pending weekend appraisal`, { count: uninspectedKnickKnacks })}</span>}
      </div>
    </div>
  );
}

export function WardrobeSection({
  player,
  onAction,
}: {
  player?: PlayerState;
  onAction?: (action: GameAction) => void;
}) {
  const { t } = useTranslation();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      <div style={{ fontSize: '0.72rem', color: '#94a3b8', textAlign: 'center', marginBottom: '2px' }}>
        {t('homeDurable.selectOutfit', { defaultValue: 'Select outfit to wear:' })}
      </div>
      {([
        { id: 'none', label: t('inventoryModal.none', { defaultValue: 'None (Street Casual)' }), weeks: Infinity, icon: '👕' },
        { id: 'casual', label: t('inventoryModal.casual', { defaultValue: 'Casual Clothes' }), weeks: player?.inventory.casualClothesWeeks || 0, icon: '👖' },
        { id: 'dress', label: t('inventoryModal.dress', { defaultValue: 'Dress Clothes' }), weeks: player?.inventory.dressClothesWeeks || 0, icon: '👔' },
        { id: 'business', label: t('inventoryModal.business', { defaultValue: 'Business Suit' }), weeks: player?.inventory.businessClothesWeeks || 0, icon: '💼' }
      ] as const).map(outfit => {
        const isSelected = (player?.inventory.selectedClothes || 'none') === outfit.id;
        const isAvailable = outfit.id === 'none' || outfit.weeks > 0;
        return (
          <button
            key={outfit.id}
            data-testid={`btn-wardrobe-${outfit.id}`}
            disabled={!isAvailable}
            onClick={() => {
              onAction?.({ type: 'change_clothes', clothes: outfit.id });
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              borderRadius: '6px',
              backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.3)' : 'rgba(255, 255, 255, 0.05)',
              border: isSelected ? '1.5px solid #3b82f6' : '1px solid rgba(255, 255, 255, 0.1)',
              color: isAvailable ? '#fff' : '#64748b',
              cursor: isAvailable ? 'pointer' : 'not-allowed',
              fontSize: '0.82rem',
              fontWeight: isSelected ? 'bold' : 'normal',
              transition: 'all 0.15s ease'
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>{outfit.icon}</span>
              <span>{outfit.label}</span>
              {isSelected && <span style={{ color: '#3b82f6', fontSize: '0.75rem', fontWeight: 'bold' }}>{t('homeDurable.wearing', { defaultValue: '✓ Wearing' })}</span>}
            </span>
            <span style={{ fontSize: '0.75rem', color: isAvailable ? '#94a3b8' : '#64748b' }}>
              {outfit.id === 'none'
                ? t('homeDurable.always', { defaultValue: 'Always' })
                : t('homeDurable.weeks', { weeks: outfit.weeks, defaultValue: `${outfit.weeks} wks` })}
            </span>
          </button>
        );
      })}
    </div>
  );
}
