import enAuth from './locales/en/auth.json' with { type: 'json' };
import enCommon from './locales/en/common.json' with { type: 'json' };
import enErrors from './locales/en/errors.json' with { type: 'json' };
import enMedia from './locales/en/media.json' with { type: 'json' };
import enMessages from './locales/en/messages.json' with { type: 'json' };
import enNotifications from './locales/en/notifications.json' with { type: 'json' };
import enPeople from './locales/en/people.json' with { type: 'json' };
import enPlans from './locales/en/plans.json' with { type: 'json' };
import enReports from './locales/en/reports.json' with { type: 'json' };
import enScheduling from './locales/en/scheduling.json' with { type: 'json' };
import enSettings from './locales/en/settings.json' with { type: 'json' };
import enSongs from './locales/en/songs.json' with { type: 'json' };
import enTeams from './locales/en/teams.json' with { type: 'json' };
import enHome from './locales/en/home.json' with { type: 'json' };
import enStaffing from './locales/en/staffing.json' with { type: 'json' };
import enTemplates from './locales/en/templates.json' with { type: 'json' };
import enLegal from './locales/en/legal.json' with { type: 'json' };

/** Feature namespaces. English defines the key contract for each. */
export const NAMESPACES = [
  'common',
  'home',
  'auth',
  'errors',
  'settings',
  'people',
  'plans',
  'templates',
  'staffing',
  'scheduling',
  'songs',
  'teams',
  'messages',
  'media',
  'reports',
  'notifications',
  'legal',
] as const;

export type Namespace = (typeof NAMESPACES)[number];

export const DEFAULT_NAMESPACE = 'common' satisfies Namespace;

/** The English catalogs, whose shape is the typed key contract. */
export const englishResources = {
  common: enCommon,
  home: enHome,
  auth: enAuth,
  errors: enErrors,
  settings: enSettings,
  people: enPeople,
  plans: enPlans,
  templates: enTemplates,
  staffing: enStaffing,
  scheduling: enScheduling,
  songs: enSongs,
  teams: enTeams,
  messages: enMessages,
  media: enMedia,
  reports: enReports,
  notifications: enNotifications,
  legal: enLegal,
};

export type EnglishResources = typeof englishResources;

/** A translation catalog tree: nested objects whose leaves are strings. */
export interface CatalogTree {
  [key: string]: string | CatalogTree;
}

export type LocaleResources = Record<Namespace, CatalogTree>;
