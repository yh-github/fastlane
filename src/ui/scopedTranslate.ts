import type { TFunction } from 'i18next';

/** Translates one text: its key, the English text, and the values it mentions. */
export type Say = (key: string, english: string, values?: Record<string, unknown>) => string;

/** For code with many texts from one section of the locale file: `say('tips', 'Tips')` looks up `section.tips`. */
export function scopedTranslate(t: TFunction, section: string): Say {
  return (key, english, values = {}) => t(`${section}.${key}`, { ...values, defaultValue: english });
}
