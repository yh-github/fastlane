import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameRules, PlayerState } from '../../../../engine/gameState';
import type { CampaignBundle } from '../../../../engine/dataLoader';
import type { HomeActionType } from '../HomeCardHelpModal';
import type { HomeStatus } from '../homeStatus';

export type WingId = 'leisure' | 'chores';

/** What the player can do from the home screens. */
export interface HomeActions {
  onRelax: () => void;
  onHost: () => void;
  onClean: () => void;
  onHireService: () => void;
  onOpenPantry?: () => void;
  onAction?: (action: any) => void | Promise<any>;
}

/** What every card in a wing gets. */
export interface WingCardProps {
  player: PlayerState;
  rules?: GameRules;
  campaign?: CampaignBundle;
  home: HomeStatus;
  actions: HomeActions;
  onHelp: (action: HomeActionType) => void;
}

const SIDES = {
  leisure: { name: 'left', position: { right: 'calc(100% + 12px)' }, closeAlign: 'flex-end' },
  chores: { name: 'right', position: { left: 'calc(100% + 12px)' }, closeAlign: 'flex-start' },
} as const;

/** A column of cards that folds out next to the building window. */
export function HomeWing({ wing, onClose, children }: { wing: WingId; onClose?: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  const side = SIDES[wing];
  const foldLabel = t('homeRelax.fold', { defaultValue: 'Fold' });
  return (
    <div
      className={`home-wing-${side.name}`}
      data-testid={`home-wing-${side.name}`}
      style={{
        position: 'absolute',
        ...side.position,
        top: '10px',
        width: 'calc(210px * var(--board-scale, 1))',
        maxHeight: 'calc(520px * var(--board-scale, 1))',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        zIndex: 60,
        overflowY: 'auto',
        paddingRight: '2px'
      }}
    >
      {onClose && (
        <div style={{ display: 'flex', justifyContent: side.closeAlign, marginBottom: '2px' }}>
          <button
            type="button"
            onClick={onClose}
            data-testid={`btn-close-wing-${wing}`}
            title={foldLabel}
            aria-label={foldLabel}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: '#cbd5e1',
              borderRadius: '4px',
              fontSize: '0.68rem',
              cursor: 'pointer',
              padding: '2px 7px',
              display: 'flex',
              alignItems: 'center',
              gap: '3px'
            }}
          >
            ✕ {foldLabel}
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
