/**
 * The engine writes some texts in English: event cards, shift costs, mistake risks.
 * They are translated where they are shown. The key of such a text is its own words,
 * and its numbers become the values n1, n2...:
 * "Overtime tier (shift #9 ≥ 8)" is `engineText.overtime_tier_shift`, with n1 = 9 and n2 = 8.
 */
export type TranslateText = (key: string, options: Record<string, unknown>) => string;

export function describeEngineText(english: string): { key: string; values: Record<string, string> } {
  const numbers = english.match(/\d+(?:\.\d+)?/g) ?? [];
  return {
    key: (english.toLowerCase().match(/[a-z]+/g) ?? []).join('_'),
    values: Object.fromEntries(numbers.map((number, index) => [`n${index + 1}`, number])),
  };
}

export function translateEngineText(t: TranslateText, english: string): string {
  const { key, values } = describeEngineText(english);
  return key ? t(`engineText.${key}`, { ...values, defaultValue: english }) : english;
}
