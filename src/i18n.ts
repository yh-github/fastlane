import i18n, { type BackendModule, type FormatterModule, type PostProcessorModule } from 'i18next';
import { initReactI18next } from 'react-i18next';

import enTranslation from './locales/en.json';
import { describeEngineText } from './locales/engineText';

/** English is built in, since it is also the fallback. Other languages load when they are chosen. */
const languageLoader: BackendModule = {
  type: 'backend',
  init: () => {},
  read: (language, _namespace, callback) => {
    if (language !== 'he') {
      callback(null, {});
      return;
    }
    import('./locales/he.json').then(
      module => callback(null, module.default),
      error => callback(error, null)
    );
  },
};

const LEFT_TO_RIGHT = '\u2066';
const END_OF_DIRECTION = '\u2069';

/**
 * In a right-to-left text "-1" and "+2..+4" would show with the sign on the wrong side.
 * Each of them is set apart, so its own order is kept and a list of them still runs from right to left.
 */
export function keepSignsBeforeNumbers(text: string): string {
  return text.replace(
    /(?<=^|[\s(:,|•→/]|-(?=\+))[+-]\$?\d+(?:[.,]\d+)*[%$]?(?:\.\.[+-]?\d+(?:\.\d+)?)?/gm,
    `${LEFT_TO_RIGHT}$&${END_OF_DIRECTION}`
  );
}

const signFixer: PostProcessorModule = {
  type: 'postProcessor',
  name: 'signs',
  process: (value, _key, _options, translator) =>
    typeof value === 'string' && translator?.language === 'he' ? keepSignsBeforeNumbers(value) : value,
};

const NAMED_SECTIONS = ['job', 'item', 'building', 'education', 'housing'] as const;
let keysByEnglishName: Map<string, string> | undefined;

/** Hebrew of one name or phrase, when there is one. */
function findHebrew(english: string): string | undefined {
  keysByEnglishName ??= new Map(NAMED_SECTIONS.flatMap(section =>
    Object.entries(enTranslation[section]).map(([id, name]) => [String(name), `${section}.${id}`] as const)));
  const nameKey = keysByEnglishName.get(english);
  if (nameKey) return i18n.t(nameKey);
  // Single words have their own list, since "Art" is a card badge but also a name somebody may choose for a player
  const { key, values } = describeEngineText(english);
  const textKey = `${/[a-z] +\S|\d/i.test(english) ? 'engineText' : 'engineWord'}.${key}`;
  return i18n.exists(textKey) ? i18n.t(textKey, values) : undefined;
}

/**
 * Messages of the engine mention jobs, items and event cards by their English names,
 * alone or in lists such as "Stove, Freezer", "Mental & Social" and "(+2 Physical, -1 Mental)".
 */
function translateNames(value: string): string {
  const isStatList = /[+-]\d/.test(value);
  const hebrew = isStatList ? undefined : findHebrew(value);
  if (hebrew) return hebrew;
  if (value.includes(', ')) return value.split(', ').map(translateNames).join(', ');
  return value.replace(/[a-z]+(?:[ -][a-z]+)*/gi, phrase => findHebrew(phrase) ?? phrase);
}

/** Names the players chose themselves. */
const CHOSEN_NAMES = new Set(['player', 'playerName']);

const nameFormatter: FormatterModule = {
  type: 'formatter',
  init: () => {},
  add: () => {},
  addCached: () => {},
  format: (value, _format, language, options) =>
    language === 'he' && typeof value === 'string' && /[a-z]/i.test(value) && !CHOSEN_NAMES.has(options?.interpolationkey)
      ? translateNames(value)
      : value,
};

const savedLang = typeof localStorage !== 'undefined' ? (localStorage.getItem('fastlane_language') || 'en') : 'en';

/** Resolves once the texts of the saved language are there. */
export const i18nReady = i18n
  .use(languageLoader)
  .use(signFixer)
  .use(nameFormatter)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: enTranslation }
    },
    partialBundledLanguages: true,
    react: { useSuspense: false },
    lng: savedLang, // Default language from localStorage or fallback
    fallbackLng: 'en',
    postProcess: ['signs'],
    interpolation: {
      escapeValue: false, // React already safes from xss
      alwaysFormat: true
    }
  });

// Handle document direction for RTL and persist language selection
i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') {
    document.documentElement.dir = lng === 'he' ? 'rtl' : 'ltr';
    document.documentElement.lang = lng;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('fastlane_language', lng);
    }
  } catch {
    // ignore
  }
});

if (typeof document !== 'undefined') {
  document.documentElement.dir = savedLang === 'he' ? 'rtl' : 'ltr';
  document.documentElement.lang = savedLang;
}

export default i18n;
