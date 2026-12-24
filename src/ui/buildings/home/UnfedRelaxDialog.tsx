import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

function DialogButton({ background, isBold, testId, onClick, children }: {
  background: string;
  isBold?: boolean;
  testId?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      data-testid={testId}
      onClick={onClick}
      style={{ padding: '6px 12px', background, color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', ...(isBold ? { fontWeight: 'bold' } : {}) }}
    >
      {children}
    </button>
  );
}

interface UnfedRelaxDialogProps {
  /** The player has ingredients that could be prepared first. */
  canCookFirst: boolean;
  onCookFirst: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Warns that relaxing on an empty stomach does lasting harm. */
export function UnfedRelaxDialog({ canCookFirst, onCookFirst, onCancel, onConfirm }: UnfedRelaxDialogProps) {
  const { t } = useTranslation();
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000,
      padding: '16px', boxSizing: 'border-box'
    }}>
      <div style={{
        background: '#2c1e1e', padding: '20px', borderRadius: '10px', maxWidth: '420px', width: '100%', maxHeight: '90vh',
        overflowY: 'auto', boxSizing: 'border-box', border: '1px solid #e74c3c', color: '#fff', boxShadow: '0 8px 32px rgba(0,0,0,0.6)'
      }}>
        <h3 style={{ margin: '0 0 10px 0', color: '#e74c3c' }}>
          ⚠️ {t('action.unfedRelaxModal.title', { defaultValue: 'Relax Without Food?' })}
        </h3>
        <p style={{ fontSize: '0.9em', lineHeight: '1.4', marginBottom: '16px' }}>
          {canCookFirst
            ? t('action.unfedRelaxModal.cookingWarning', { defaultValue: 'You have ingredients in your pantry but have not prepared or eaten any meals this week! Relaxing unfed will permanently reduce your Max Physical and Max Mental capacity by 1.' })
            : t('action.unfedRelaxModal.warning', { defaultValue: 'You have no food in your inventory! Relaxing while starving will permanently reduce your Max Physical and Max Mental capacity by 1.' })}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          {canCookFirst && (
            <DialogButton background="#10b981" isBold onClick={onCookFirst}>
              🍳 {t('action.unfedRelaxModal.cookFirst', { defaultValue: 'Prepare Food First' })}
            </DialogButton>
          )}
          <DialogButton background="#555" onClick={onCancel}>
            ✕ {t('action.unfedRelaxModal.cancel', { defaultValue: 'Cancel' })}
          </DialogButton>
          <DialogButton background="#e74c3c" isBold testId="confirm-unfed-relax" onClick={onConfirm}>
            ⚠️ {t('action.unfedRelaxModal.confirm', { defaultValue: 'Relax Anyway' })}
          </DialogButton>
        </div>
      </div>
    </div>,
    document.body
  );
}
