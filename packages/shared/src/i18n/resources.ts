/**
 * Explicit catalog imports for every runtime. Static JSON imports (with the
 * standard `type: 'json'` attribute) are compiled into `dist/` by tsc, read
 * natively by Node, and bundled by Vite and Metro — no runtime file loading,
 * no bundler-specific glob.
 *
 * Adding a namespace: create `locales/<code>/<namespace>.json` for every
 * language, import it in `resources-<code>.ts`, and add it to `NAMESPACES`.
 */

import type { SupportedLocale } from './locales.js';
import {
  DEFAULT_NAMESPACE,
  NAMESPACES,
  englishResources,
  type CatalogTree,
  type EnglishResources,
  type LocaleResources,
  type Namespace,
} from './resources-en.js';
import { vietnameseResources } from './resources-vi.js';

export {
  DEFAULT_NAMESPACE,
  NAMESPACES,
  englishResources,
  type CatalogTree,
  type EnglishResources,
  type LocaleResources,
  type Namespace,
};

/**
 * Every language's catalogs. Other languages may legitimately use different
 * plural suffixes than English (Vietnamese has only `_other`), so they are
 * checked by `validateCatalogs` rather than by the English type.
 */
export const resources: Record<SupportedLocale, LocaleResources> = {
  en: englishResources,
  vi: vietnameseResources,
};
