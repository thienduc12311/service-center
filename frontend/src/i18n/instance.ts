import { initReactI18next } from 'react-i18next';
import {
  LanguagePreferenceController,
  type LanguageStorage,
  type SupportedLocale,
} from '@service-center/shared';
import { addLocaleCatalog, createI18nWithCatalogs } from '@service-center/shared/i18n/engine-core';
import { englishResources } from '@service-center/shared/i18n/resources-en';
import { api } from '../lib/api';

/**
 * Browser adapter: localStorage for the device choice and per-account cache,
 * `navigator.languages` for detection, `navigator.onLine` as a connectivity
 * hint. Everything else lives in the shared controller.
 */

const browserStorage: LanguageStorage = {
  get: (key) => {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      console.warn('[i18n] storage unavailable', error);
      return null;
    }
  },
  set: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      console.warn('[i18n] could not store language', error);
    }
  },
  remove: (key) => {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.warn('[i18n] could not clear language', error);
    }
  },
};

export const browserLanguages = (): readonly string[] =>
  navigator.languages?.length ? navigator.languages : navigator.language ? [navigator.language] : [];

/**
 * The single i18next instance for the web app.
 * English is bundled synchronously as the fallback; non-English catalogs are
 * loaded on demand so initial page loads skip ~390 KB of unused JSON.
 */
export const i18n = createI18nWithCatalogs({
  catalogs: { en: englishResources },
  configure: (instance) => {
    instance.use(initReactI18next);
  },
  onMissingKey: import.meta.env.DEV
    ? (locale, namespace, key) => console.warn(`[i18n] missing ${locale}/${namespace}:${key}`)
    : undefined,
});

const loadedLocales = new Set<SupportedLocale>(['en']);
const loadingLocales = new Map<SupportedLocale, Promise<void>>();

/** Dynamically fetches and registers a non-English locale catalog once. */
export const ensureLocaleLoaded = (locale: SupportedLocale): Promise<void> => {
  if (loadedLocales.has(locale)) return Promise.resolve();
  const pending = loadingLocales.get(locale);
  if (pending) return pending;
  const loader = (async () => {
    if (locale === 'vi') {
      const { vietnameseResources } = await import('@service-center/shared/i18n/resources-vi');
      addLocaleCatalog(i18n, 'vi', vietnameseResources);
      loadedLocales.add('vi');
    }
  })().finally(() => {
    loadingLocales.delete(locale);
  });
  loadingLocales.set(locale, loader);
  return loader;
};

export const languageController = new LanguagePreferenceController({
  storage: browserStorage,
  detectLocales: browserLanguages,
  isOnline: () => navigator.onLine,
  api: {
    // Explicitly scoped: a response or write can never land on another church.
    load: (context) => api.getLanguagePreference({ organizationId: context.organizationId }),
    save: (context, preferred) =>
      api.updateLanguagePreference({ preferred_language: preferred }, { organizationId: context.organizationId }),
  },
});
