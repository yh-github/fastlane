import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useEscapeLayers } from '../../hooks/useEscapeLayers';
import { ApartmentFurnishings } from './ApartmentFurnishings';
import { DurableCardModal } from './DurableCardModal';
import { HomeFlankingWings } from './HomeFlankingWings';
import { ActionFeedbackBanner, dockBottom, InModal, type HomePanelProps, type InspectedDurable } from './homePanel';
import { MessDetailsPopup } from './MessDetailsPopup';
import { SpaceMessBar } from './SpaceMessBar';
import { useHomeModalLayout } from './useHomeModalLayout';
import type { WingId } from './wings/HomeWing';

interface DockTone {
  /** Accent colour, as `r, g, b`. */
  accent: string;
  border: string;
  text: string;
  activeEnd: string;
  idleEnd: string;
}

const DOCK_TONES: Record<WingId | 'kitchen', DockTone> = {
  leisure: { accent: '16, 185, 129', border: '#10b981', text: '#6ee7b7', activeEnd: 'rgba(5, 150, 105, 0.95)', idleEnd: 'rgba(6, 78, 59, 0.85)' },
  kitchen: { accent: '245, 158, 11', border: '#f59e0b', text: '#fde68a', activeEnd: 'rgba(217, 119, 6, 0.95)', idleEnd: 'rgba(120, 53, 15, 0.85)' },
  chores: { accent: '129, 140, 248', border: '#818cf8', text: '#c7d2fe', activeEnd: 'rgba(99, 102, 241, 0.95)', idleEnd: 'rgba(30, 27, 75, 0.85)' },
};

function DockButton({ testId, tone, isHighlighted, onClick, children }: {
  testId: string;
  tone: DockTone;
  isHighlighted: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      style={{
        padding: '5px 14px',
        borderRadius: '6px',
        border: isHighlighted ? `2px solid ${tone.border}` : `1.5px solid rgba(${tone.accent}, 0.5)`,
        background: isHighlighted
          ? `linear-gradient(135deg, rgba(${tone.accent}, 0.95) 0%, ${tone.activeEnd} 100%)`
          : `linear-gradient(135deg, rgba(15, 23, 42, 0.92) 0%, ${tone.idleEnd} 100%)`,
        color: isHighlighted ? '#000' : tone.text,
        fontSize: '0.80rem',
        fontWeight: 800,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        boxShadow: isHighlighted
          ? `0 0 14px rgba(${tone.accent}, 0.8), 0 4px 10px rgba(0,0,0,0.7)`
          : '0 3px 8px rgba(0,0,0,0.6)',
        transition: 'all 0.15s ease',
        whiteSpace: 'nowrap'
      }}
    >
      {children}
    </button>
  );
}

function FoldArrow({ children }: { children: ReactNode }) {
  return <span style={{ fontSize: '0.65rem', opacity: 0.8 }}>{children}</span>;
}

/** The furnished apartment, with the home actions folded away behind buttons on the window's border. */
export function HomeApartmentView({
  player, campaign, rules, economicIndex = 0, housingName, home, actions, actionFeedback, onOpenInventory
}: HomePanelProps) {
  const { t } = useTranslation();
  const [activeWing, setActiveWing] = useState<WingId | null>(null);
  const [inspectedDurable, setInspectedDurable] = useState<InspectedDurable | null>(null);
  const [showMessDetails, setShowMessDetails] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const modal = useHomeModalLayout(panelRef);
  const { isFed } = home.relax;

  useEscapeLayers([
    { isOpen: showMessDetails, close: () => setShowMessDetails(false) },
    { isOpen: !!inspectedDurable, close: () => setInspectedDurable(null) },
  ]);

  const toggleWing = (wing: WingId) => setActiveWing(activeWing === wing ? null : wing);

  return (
    <div
      ref={panelRef}
      className="home-apartment-panel"
      style={{
        width: '100%',
        height: '100%',
        flex: '1 1 auto',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        position: 'relative',
        paddingBottom: 0
      }}
    >
      <ActionFeedbackBanner feedback={actionFeedback} />
      <SpaceMessBar space={home.space} rules={rules} variant="apartment" onShowDetails={() => setShowMessDetails(true)} />
      {showMessDetails && (
        <MessDetailsPopup
          housingName={housingName || player.currentHousingId}
          space={home.space}
          showTotalUsed
          onClose={() => setShowMessDetails(false)}
        />
      )}

      <ApartmentFurnishings
        player={player}
        campaign={campaign}
        rules={rules}
        onInspectDurable={setInspectedDurable}
        onOpenInventory={onOpenInventory}
      />

      {activeWing && (
        <InModal modal={modal}>
          <HomeFlankingWings
            activeWing={activeWing}
            onCloseWing={() => setActiveWing(null)}
            player={player}
            rules={rules}
            campaign={campaign}
            home={home}
            actions={actions}
          />
        </InModal>
      )}

      <InModal modal={modal}>
        <div
          className="home-docked-actions"
          data-testid="home-docked-actions"
          style={{
            position: 'absolute',
            bottom: dockBottom(modal),
            left: '50%',
            transform: 'translate(-50%, 50%)',
            zIndex: 70,
            display: 'flex',
            gap: '10px',
            justifyContent: 'center',
            alignItems: 'center',
            pointerEvents: 'auto'
          }}
        >
          <DockButton
            testId="toggle-wing-leisure"
            tone={DOCK_TONES.leisure}
            isHighlighted={activeWing === 'leisure'}
            onClick={() => toggleWing('leisure')}
          >
            <span>🧘</span>
            <span>{t('homeRelax.btnLeisure', { defaultValue: 'Leisure' })}</span>
            <FoldArrow>{activeWing === 'leisure' ? '◀' : '▶'}</FoldArrow>
          </DockButton>

          {rules?.enableCookingSystem && (
            <DockButton testId="btn-docked-kitchen" tone={DOCK_TONES.kitchen} isHighlighted={!isFed} onClick={actions.onOpenPantry}>
              <span>🍳</span>
              <span>{isFed ? t('homeRelax.btnKitchen', { defaultValue: 'Kitchen' }) : t('homeRelax.btnCookMeals', { defaultValue: 'Meal Prep' })}</span>
            </DockButton>
          )}

          <DockButton
            testId="toggle-wing-chores"
            tone={DOCK_TONES.chores}
            isHighlighted={activeWing === 'chores'}
            onClick={() => toggleWing('chores')}
          >
            <FoldArrow>{activeWing === 'chores' ? '▶' : '◀'}</FoldArrow>
            <span>🧹</span>
            <span>{t('homeRelax.btnChores', { defaultValue: 'Chores' })}</span>
          </DockButton>
        </div>
      </InModal>

      {inspectedDurable && (
        <DurableCardModal
          durable={inspectedDurable}
          player={player}
          campaign={campaign}
          rules={rules}
          economicIndex={economicIndex}
          onAction={actions.onAction}
          onOpenKitchen={actions.onOpenPantry}
          onClose={() => setInspectedDurable(null)}
        />
      )}
    </div>
  );
}
