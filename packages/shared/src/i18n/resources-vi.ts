import viAuth from './locales/vi/auth.json' with { type: 'json' };
import viCommon from './locales/vi/common.json' with { type: 'json' };
import viErrors from './locales/vi/errors.json' with { type: 'json' };
import viMedia from './locales/vi/media.json' with { type: 'json' };
import viMessages from './locales/vi/messages.json' with { type: 'json' };
import viNotifications from './locales/vi/notifications.json' with { type: 'json' };
import viPeople from './locales/vi/people.json' with { type: 'json' };
import viPlans from './locales/vi/plans.json' with { type: 'json' };
import viReports from './locales/vi/reports.json' with { type: 'json' };
import viScheduling from './locales/vi/scheduling.json' with { type: 'json' };
import viSettings from './locales/vi/settings.json' with { type: 'json' };
import viSongs from './locales/vi/songs.json' with { type: 'json' };
import viTeams from './locales/vi/teams.json' with { type: 'json' };
import viHome from './locales/vi/home.json' with { type: 'json' };
import viStaffing from './locales/vi/staffing.json' with { type: 'json' };
import viTemplates from './locales/vi/templates.json' with { type: 'json' };
import viLegal from './locales/vi/legal.json' with { type: 'json' };
import type { LocaleResources } from './resources-en.js';

export const vietnameseResources: LocaleResources = {
  common: viCommon,
  home: viHome,
  auth: viAuth,
  errors: viErrors,
  settings: viSettings,
  people: viPeople,
  plans: viPlans,
  templates: viTemplates,
  staffing: viStaffing,
  scheduling: viScheduling,
  songs: viSongs,
  teams: viTeams,
  messages: viMessages,
  media: viMedia,
  reports: viReports,
  notifications: viNotifications,
  legal: viLegal,
};
