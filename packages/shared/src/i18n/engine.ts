/**
 * One i18next configuration for every runtime. Clients wrap the instance in
 * their React adapter; the server never changes an instance's language and
 * instead asks for a translator fixed to one recipient's locale.
 */

import type { i18n, TFunction } from 'i18next';
import type { LocaleRegistry, SupportedLocale } from './locales.js';
import { resources, type LocaleResources, type Namespace } from './resources.js';
import { createI18nWithCatalogs, type MissingKeyReporter } from './engine-core.js';

export type { MissingKeyReporter };
export {
  addLocaleCatalog,
  createI18nWithCatalogs,
  translateMessage,
  type CreateI18nCoreOptions,
} from './engine-core.js';

export interface CreateI18nOptions<Code extends string = SupportedLocale> {
  /** Initial display language. */
  locale?: Code;
  /** Defaults to the application registry; tests pass one with an extra language. */
  registry?: LocaleRegistry<Code>;
  /** Defaults to the bundled catalogs. */
  catalogs?: Record<Code, LocaleResources>;
  /**
   * Development diagnostics for missing keys. Released builds pass nothing;
   * either way a missing key renders as an empty string, never the raw key.
   */
  onMissingKey?: MissingKeyReporter;
  /** Registers plugins (e.g. react-i18next's `initReactI18next`) before initialization. */
  configure?: (instance: i18n) => void;
}

/**
 * A new, independent i18next instance (never the global singleton), fully
 * initialized synchronously from bundled resources.
 */
export const createI18n = <Code extends string = SupportedLocale>(options: CreateI18nOptions<Code> = {}): i18n =>
  createI18nWithCatalogs({
    ...options,
    catalogs: options.catalogs ?? (resources as unknown as Record<Code, LocaleResources>),
  });

/** A translation function fixed to one language and namespace. */
export type FixedTranslator<N extends Namespace = Namespace> = TFunction<N>;

let serverInstance: i18n | null = null;

/**
 * Server-side translator for one recipient or request. The shared instance is
 * initialized once and its language is never changed; `getFixedT` returns a
 * function bound to `locale`, so concurrent recipients cannot affect each
 * other.
 */
export const translatorFor = <N extends Namespace>(locale: SupportedLocale, namespace: N): FixedTranslator<N> => {
  serverInstance ??= createI18n();
  return serverInstance.getFixedT(locale, namespace) as FixedTranslator<N>;
};
