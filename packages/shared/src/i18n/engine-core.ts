import i18next, { type i18n } from 'i18next';
import { FALLBACK_LOCALE, localeRegistry, type LocaleRegistry, type SupportedLocale } from './locales.js';
import { DEFAULT_NAMESPACE, NAMESPACES, type LocaleResources } from './resources-en.js';
import { preparePluralResources } from './plurals.js';
import type { TranslatableMessage, TranslationValues } from './types.js';

/** Called for a key missing from every language, including English. */
export type MissingKeyReporter = (locale: string, namespace: string, key: string) => void;

export interface CreateI18nCoreOptions<Code extends string = SupportedLocale> {
  /** Initial display language. */
  locale?: Code;
  /** Defaults to the application registry; tests pass one with an extra language. */
  registry?: LocaleRegistry<Code>;
  /** Initial catalogs to register synchronously. Additional locales can be added lazily via `addLocaleCatalog`. */
  catalogs: Partial<Record<Code, LocaleResources>>;
  /** Development diagnostics for missing keys. */
  onMissingKey?: MissingKeyReporter;
  /** Registers plugins (e.g. react-i18next's `initReactI18next`) before initialization. */
  configure?: (instance: i18n) => void;
}

/**
 * Creates an i18next instance using only the catalogs supplied by the caller
 * (without statically pulling every language into the bundle).
 */
export const createI18nWithCatalogs = <Code extends string = SupportedLocale>(
  options: CreateI18nCoreOptions<Code>,
): i18n => {
  const registry = options.registry ?? (localeRegistry as unknown as LocaleRegistry<Code>);
  const prepared = preparePluralResources(options.catalogs as Record<string, LocaleResources>);
  const instance = i18next.createInstance();
  options.configure?.(instance);
  void instance.init({
    resources: prepared,
    lng: options.locale ?? registry.fallback,
    fallbackLng: registry.fallback,
    supportedLngs: [...registry.codes],
    load: 'currentOnly',
    nonExplicitSupportedLngs: false,
    ns: [...NAMESPACES],
    defaultNS: DEFAULT_NAMESPACE,
    fallbackNS: false,
    initAsync: false,
    returnNull: false,
    returnEmptyString: false,
    interpolation: { escapeValue: false, skipOnVariables: true },
    saveMissing: Boolean(options.onMissingKey),
    missingKeyHandler: options.onMissingKey
      ? (languages, namespace, key) => options.onMissingKey?.(languages[0] ?? FALLBACK_LOCALE, namespace, key)
      : false,
    parseMissingKeyHandler: () => '',
    react: { useSuspense: false },
  });
  return instance;
};

/** Registers a lazily loaded locale's namespaces onto an existing i18next instance. */
export const addLocaleCatalog = (instance: i18n, locale: string, catalog: LocaleResources): void => {
  const prepared = preparePluralResources({ [locale]: catalog })[locale];
  if (!prepared) return;
  for (const ns of NAMESPACES) {
    const bundle = prepared[ns];
    if (bundle) instance.addResourceBundle(locale, ns, bundle, true, true);
  }
};

type RuntimeTranslate = (key: string, values?: TranslationValues) => string;

/**
 * Renders a key chosen at runtime (an API error code, a message passed
 * across a boundary). `TranslatableMessage.key` is already constrained to
 * real namespaced keys, so only i18next's literal-key overloads are bypassed.
 */
export const translateMessage = (instance: i18n, message: TranslatableMessage): string =>
  (instance.t as unknown as RuntimeTranslate)(message.key, message.values);
