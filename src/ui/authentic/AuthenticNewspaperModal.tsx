/** AuthenticNewspaperModal.tsx — The Daily News (script 215). */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameEvent } from '../../engine/gameState';
import { AuthenticButton, AuthenticOverlay, Sprite, useAuthenticKeys } from './AuthenticWindow';
import { SIERRA_TEXT } from './sierraStyle';

/** The original headline for each piece of news, by its number in text 215. */
const SIERRA_HEADLINES: Record<string, number> = {
  'newspaper.crash_major': 1,
  'newspaper.crash_moderate': 2,
  'newspaper.crash_minor': 3,
  'newspaper.boom': 4,
  'newspaper.stocks.gold_up': 5,
  'newspaper.stocks.gold_down': 6,
  'newspaper.stocks.silver_up': 7,
  'newspaper.stocks.silver_down': 8,
  'newspaper.stocks.pork_up': 9,
  'newspaper.stocks.pork_down': 10,
  'newspaper.stocks.blue_chip_up': 11,
  'newspaper.stocks.blue_chip_down': 12,
  'newspaper.stocks.penny_up': 13,
  'newspaper.stocks.penny_down': 14,
  'newspaper.stocks.investments_up': 18,
  'newspaper.stocks.investments_down': 19,
  'newspaper.stocks.economy_up': 20,
  'newspaper.stocks.economy_down': 21,
};
const APARTMENT_ROBBERY = 15;
const STREET_ROBBERY = 16;

const SPIN_CELS = 6;
const SPIN_MS = 70;

interface AuthenticNewspaperModalProps {
  headline: GameEvent | null;
  /** Wild Willy was in the player's home, not in the street. */
  isApartmentRobbery?: boolean;
  onClose: () => void;
}

export function AuthenticNewspaperModal({ headline, isApartmentRobbery = false, onClose }: AuthenticNewspaperModalProps) {
  const { t } = useTranslation();
  const [spinCel, setSpinCel] = useState(0);
  const isSpinning = spinCel < SPIN_CELS;

  useEffect(() => {
    if (!isSpinning) return;
    const timer = setTimeout(() => setSpinCel(cel => cel + 1), SPIN_MS);
    return () => clearTimeout(timer);
  }, [spinCel, isSpinning]);

  const stopSpinning = () => setSpinCel(SPIN_CELS);

  useAuthenticKeys(event => {
    if (!['Escape', 'Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (isSpinning) stopSpinning();
    else onClose();
  });

  if (!headline) return null;

  const number = headline.key === 'newspaper.robbery'
    ? (isApartmentRobbery ? APARTMENT_ROBBERY : STREET_ROBBERY)
    : SIERRA_HEADLINES[headline.key];
  const text = number ? t(`newspaper.sierra.${number}`) : t(headline.key, headline.params as any) as string;
  const { stockTip } = headline;

  return (
    <AuthenticOverlay testId="authentic-newspaper-modal" onClick={isSpinning ? stopSpinning : undefined}>
      {isSpinning ? (
        <div data-testid="newspaper-spinning-anim">
          <Sprite src="newspaper/backdrop.png" left={0} top={0} width={183} height={112} />
          <Sprite src={`newspaper/spinning/spin_${spinCel}.png`} left={56} top={35} width={80} height={55} />
        </div>
      ) : (
        <div data-testid="newspaper-front-page">
          <Sprite src="newspaper/bg_newspaper.png" alt="Daily News" left={0} top={0} width={183} height={112} />
          <div
            data-testid="newspaper-headline"
            style={{
              ...SIERRA_TEXT.newspaper,
              position: 'absolute', left: '11px', top: '43px', width: '155px', transform: 'translateY(-50%)',
              textAlign: 'center', whiteSpace: 'pre-line', color: '#000',
            }}
          >
            {text}
          </div>
          {stockTip && (
            <div
              data-testid="market-watch-column"
              style={{
                ...SIERRA_TEXT.list,
                position: 'absolute', left: '11px', top: '66px', width: '155px', boxSizing: 'border-box',
                padding: '3px', border: '1px solid #000', backgroundColor: '#f8f8f0', color: '#000', lineHeight: '8px',
              }}
            >
              <div>Market Watch - {stockTip.action.toUpperCase()}</div>
              <div>{t(stockTip.headlineKey)}</div>
            </div>
          )}
          <AuthenticButton testId="newspaper-done-btn" name="done" left={143} onClick={onClose} label={t('newspaper.close', { defaultValue: 'Close Newspaper' })} />
        </div>
      )}
    </AuthenticOverlay>
  );
}
