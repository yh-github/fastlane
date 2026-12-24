import { translateEngineText, type TranslateText } from '../locales/engineText';

/**
 * What a weekend card tells. Campaigns number their weekends differently, so the
 * numbered text is only used when it really is this card's text.
 */
export function translateWeekendText(t: TranslateText, card: { eventKey: string; fluff: string }): string {
  const isKnown = t(card.eventKey, { lng: 'en', defaultValue: '' }) === card.fluff;
  return isKnown ? t(card.eventKey, { defaultValue: card.fluff }) : translateEngineText(t, card.fluff);
}
