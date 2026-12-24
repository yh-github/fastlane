/** AuthenticDiplomaModal.tsx — The scroll handed out for a degree (script 230). */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthenticButton, AuthenticOverlay, AuthenticText, Sprite, useAuthenticKeys } from './AuthenticWindow';

const LAST_CEL = 4;
const UNROLL_MS = 60;

interface AuthenticDiplomaModalProps {
  degreeName: string;
  onClose: () => void;
}

export function AuthenticDiplomaModal({ degreeName, onClose }: AuthenticDiplomaModalProps) {
  const { t } = useTranslation();
  const [cel, setCel] = useState(0);
  const isUnrolled = cel === LAST_CEL;

  useEffect(() => {
    if (isUnrolled) return;
    const timer = setTimeout(() => setCel(current => current + 1), UNROLL_MS);
    return () => clearTimeout(timer);
  }, [cel, isUnrolled]);

  useAuthenticKeys(event => {
    if (!['Escape', 'Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (isUnrolled) onClose();
    else setCel(LAST_CEL);
  });

  return (
    <AuthenticOverlay testId="authentic-diploma-modal" onClick={isUnrolled ? undefined : () => setCel(LAST_CEL)}>
      <Sprite src="diploma/bg_diploma.png" left={0} top={0} width={183} height={112} />
      <Sprite
        testId="diploma-scroll-img" src={`diploma/scroll/scroll_${cel}.png`}
        alt="Congratulations! You have earned a degree in" left={22} top={15} width={153} height={cel < 3 ? 85 : 84}
      />
      {isUnrolled && <AuthenticText testId="diploma-text-overlay" font="diploma" center={97} top={71}>{degreeName}</AuthenticText>}
      <AuthenticButton testId="diploma-done-btn" name="done" left={143} onClick={onClose} label={t('diploma.close', { defaultValue: 'Close Diploma' })} />
    </AuthenticOverlay>
  );
}
