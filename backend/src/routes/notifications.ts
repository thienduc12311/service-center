import { Router } from 'express';
import {
  encodeKeysetCursor,
  listNotificationsQuerySchema,
  markNotificationsReadSchema,
  registerDeviceSchema,
  revokeDeviceRegistrationSchema,
  type ClearReadNotificationsResult,
  type ListNotificationsQuery,
  type MarkNotificationsReadInput,
  type NotificationFeed,
  type NotificationFeedItem,
  type RegisterDeviceInput,
  type RevokeDeviceRegistrationInput,
  type UnreadNotificationCount,
} from '@service-center/shared';
import { beforeFilter } from '../lib/keyset.js';
import { param } from '../lib/params.js';
import { parsedQuery, validateBody, validateQuery } from '../lib/validate.js';
import { adminDb, raw, unwrap, unwrapDeleted, unwrapOne, type Db } from '../lib/supabase.js';
import { HttpError, fromPostgrestError } from '../lib/errors.js';
import {
  generateDeviceRegistration,
  hashDeviceRevocationSecret,
} from '../services/device-registrations.js';

export const notificationsRouter: Router = Router();
export const devicesRouter: Router = Router();
export const deviceRevocationsRouter: Router = Router();

/**
 * Unread for the caller — in one organization (what the bell shows), or with
 * `orgId` null across every organization RLS still lets them read (what the
 * app-icon badge shows; the push dispatcher counts the same set).
 */
const unreadCountFor = async (db: Db, orgId: string | null, userId: string): Promise<number> => {
  let query = db
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null);
  if (orgId) query = query.eq('organization_id', orgId);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
};

const unreadCounts = async (db: Db, orgId: string, userId: string): Promise<UnreadNotificationCount> => {
  const [unread, accountUnread] = await Promise.all([
    unreadCountFor(db, orgId, userId),
    unreadCountFor(db, null, userId),
  ]);
  return { unread, account_unread: accountUnread };
};

// ------------------------------------------------------------- the feed ----
notificationsRouter.get('/', validateQuery(listNotificationsQuerySchema), async (req, res) => {
  const { limit, before, unread_only } = parsedQuery<ListNotificationsQuery>(res);

  let query = raw(req.db)
    .from('notifications')
    .select('*, plan:plans(id, title, service_date)')
    .eq('organization_id', req.orgId)
    .eq('user_id', req.auth.userId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit);

  // Keyset rather than offset: the feed only ever pages backwards in time.
  if (before) query = query.or(beforeFilter(before));
  if (unread_only) query = query.is('read_at', null);

  const [rawItems, unread] = await Promise.all([
    unwrap(query),
    unreadCountFor(req.db, req.orgId, req.auth.userId),
  ]);
  const items = (rawItems ?? []) as unknown as NotificationFeedItem[];
  const lastItem = items[items.length - 1];
  const feed: NotificationFeed = {
    items,
    unread,
    next_cursor: items.length === limit && lastItem ? encodeKeysetCursor(lastItem) : null,
  };
  res.json(feed);
});

notificationsRouter.get('/unread-count', async (req, res) => {
  res.json(await unreadCounts(req.db, req.orgId, req.auth.userId));
});

notificationsRouter.get('/:id', async (req, res) => {
  const item = await unwrap(
    raw(req.db)
      .from('notifications')
      .select('*, plan:plans(id, title, service_date)')
      .eq('id', param(req, 'id'))
      .eq('organization_id', req.orgId)
      .eq('user_id', req.auth.userId)
      .maybeSingle(),
  );
  if (!item) throw HttpError.notFound('Notification not found');
  res.json(item as unknown as NotificationFeedItem);
});

/** Marks the given notifications read, or the whole feed when `ids` is omitted. */
notificationsRouter.post('/read', validateBody(markNotificationsReadSchema), async (req, res) => {
  const { ids } = req.body as MarkNotificationsReadInput;

  // RLS already limits this to the caller's own rows; the filters keep it
  // scoped to the active organization as well.
  let update = req.db
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('organization_id', req.orgId)
    .eq('user_id', req.auth.userId)
    .is('read_at', null);
  if (ids?.length) update = update.in('id', ids);

  await unwrap(update);
  res.json(await unreadCounts(req.db, req.orgId, req.auth.userId));
});

/**
 * Permanently deletes every read notification the caller has in the active
 * organization. Unread ones are kept so a bulk clear never hides something
 * the caller has not seen yet.
 */
notificationsRouter.post('/clear-read', async (req, res) => {
  const { count, error } = await req.db
    .from('notifications')
    .delete({ count: 'exact' })
    .eq('organization_id', req.orgId)
    .eq('user_id', req.auth.userId)
    .not('read_at', 'is', null);
  if (error) throw fromPostgrestError(error);

  const result: ClearReadNotificationsResult = {
    deleted: count ?? 0,
    ...(await unreadCounts(req.db, req.orgId, req.auth.userId)),
  };
  res.json(result);
});

/** Permanently deletes one notification. 404 when it is gone or not the caller's. */
notificationsRouter.delete('/:id', async (req, res) => {
  const id = param(req, 'id');
  await unwrapDeleted(
    req.db
      .from('notifications')
      .delete()
      .eq('id', id)
      .eq('organization_id', req.orgId)
      .eq('user_id', req.auth.userId)
      .select('id'),
    'Notification not found',
  );
  res.status(204).end();
});

// ------------------------------------------------------- device registry ----
/**
 * Registers this device's Expo push token. Not organization-scoped: a device
 * belongs to the person, across every organization they are a member of.
 *
 * Written with the service role because an Expo token is globally unique — a
 * phone handed to someone else, or an app reinstall, must move the row to the
 * new owner, which RLS (rightly) would not allow the new owner to do.
 */
devicesRouter.post('/', validateBody(registerDeviceSchema), async (req, res) => {
  const { token, platform, device_name, show_badge } = req.body as RegisterDeviceInput;
  const registration = generateDeviceRegistration();
  const device = await unwrapOne(
    adminDb
      .from('device_push_tokens')
      .upsert(
        {
          user_id: req.auth.userId,
          token,
          platform,
          device_name: device_name ?? null,
          show_badge: show_badge ?? true,
          last_seen_at: registration.lastSeenAt,
          lease_expires_at: registration.leaseExpiresAt,
          revocation_secret_hash: registration.revocationSecretHash,
        },
        { onConflict: 'token' },
      )
      .select('token, platform, device_name, lease_expires_at, show_badge')
      .single(),
  );
  res.status(201).json({
    ...device,
    revocation_secret: registration.revocationSecret,
  });
});

/**
 * Narrow fallback for a registration that finishes after auth disappears.
 * Always returns 204 so token ownership/existence is not disclosed.
 */
deviceRevocationsRouter.post(
  '/',
  validateBody(revokeDeviceRegistrationSchema),
  async (req, res) => {
    const { token, revocation_secret } = req.body as RevokeDeviceRegistrationInput;
    await unwrap(
      adminDb
        .from('device_push_tokens')
        .delete()
        .eq('token', token)
        .eq('revocation_secret_hash', hashDeviceRevocationSecret(revocation_secret)),
    );
    res.status(204).end();
  },
);

devicesRouter.delete('/:token', async (req, res) => {
  await unwrapDeleted(
    req.db.from('device_push_tokens').delete().eq('token', param(req, 'token')).select('token'),
    'Device not found',
  );
  res.status(204).end();
});
