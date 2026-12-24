/** Pieces shared by the furnished apartment view and the basic home panel. */
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { CampaignBundle } from '../../../engine/dataLoader';
import type { GameRules, OwnedAppliance, PlayerState } from '../../../engine/gameState';
import type { HomeStatus } from './homeStatus';
import type { HomeActions } from './wings/HomeWing';

export interface ActionFeedback { message: string; isError: boolean }

/** The furnishing whose card is open. */
export interface InspectedDurable {
  id: string;
  isBook?: boolean;
  applianceData?: OwnedAppliance;
  isOwned?: boolean;
}

export interface HomePanelProps {
  player: PlayerState;
  campaign?: CampaignBundle;
  rules?: GameRules;
  economicIndex?: number;
  housingName: string;
  home: HomeStatus;
  actions: HomeActions;
  actionFeedback: ActionFeedback | null;
  onOpenInventory?: (section?: string) => void;
}

/** The outcome of the last action, when there is something to say about it. */
export function ActionFeedbackBanner({ feedback }: { feedback: ActionFeedback | null }) {
  if (!feedback) return null;
  const { isError, message } = feedback;
  return (
    <div style={{
      padding: '6px 10px',
      marginBottom: '8px',
      borderRadius: '5px',
      backgroundColor: isError ? 'rgba(231, 76, 60, 0.2)' : 'rgba(46, 204, 113, 0.2)',
      border: `1px solid ${isError ? '#e74c3c' : '#2ecc71'}`,
      color: isError ? '#ff8585' : '#85ffb5',
      fontSize: '12px',
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
      flexShrink: 0
    }}>
      <span>{isError ? '⚠️' : '✓'}</span>
      <span>{message}</span>
    </div>
  );
}

/** Renders into the building window when there is one, so its content is not clipped by the scrolling panel. */
export function InModal({ modal, children }: { modal: HTMLElement | null; children: ReactNode }) {
  return modal ? createPortal(children, modal) : <>{children}</>;
}

/** Vertical position of buttons that sit on the building window's bottom border. */
export function dockBottom(modal: HTMLElement | null): string {
  return modal ? '0px' : 'calc(-18px * var(--board-scale, 1))';
}
