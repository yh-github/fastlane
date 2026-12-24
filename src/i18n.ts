import i18n, { type BackendModule, type PostProcessorModule } from 'i18next';
import { initReactI18next } from 'react-i18next';

import enTranslation from './locales/en.json';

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

const LEFT_TO_RIGHT_MARK = '\u200E';

/** In a right-to-left text "-1" and "+2" would show with the sign on the wrong side; the mark keeps it before the number. */
export function keepSignsBeforeNumbers(text: string): string {
  return text.replace(/(?<=^|[\s(:,|•→/]|-(?=\+))[+-](?=[\d$])/gm, `${LEFT_TO_RIGHT_MARK}$&`);
}

const signFixer: PostProcessorModule = {
  type: 'postProcessor',
  name: 'signs',
  process: (value, _key, _options, translator) =>
    typeof value === 'string' && translator?.language === 'he' ? keepSignsBeforeNumbers(value) : value,
};

const savedLang = typeof localStorage !== 'undefined' ? (localStorage.getItem('fastlane_language') || 'en') : 'en';

/** Resolves once the texts of the saved language are there. */
export const i18nReady = i18n
  .use(languageLoader)
  .use(signFixer)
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
      escapeValue: false // React already safes from xss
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
