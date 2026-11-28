import { useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AVATAR_MIME_TYPES,
  STORAGE_BUCKETS,
  avatarFileProblem,
  avatarObjectPath,
  isAvatarMimeType,
  type AvatarTarget,
  LocalizedError,
} from '@service-center/shared';
import { supabase } from '../lib/supabase';
import { explainStorageUploadError } from '../lib/storage-quota';
import { Avatar, Button, ErrorNotice } from './ui';
import { Icon } from './icons';

export interface AvatarUploadProps {
  name: string | null | undefined;
  url: string | null | undefined;
  /** Whose picture: decides the storage folder the bucket policies allow. */
  target: AvatarTarget;
  /** Saves the new public URL (or null to remove it) on the profile or Person. */
  onChange: (url: string | null) => Promise<unknown>;
}

/** A profile picture with upload and remove; the file goes straight to the `avatars` bucket. */
export const AvatarUpload = ({ name, url, target, onChange }: AvatarUploadProps) => {
  const { t } = useTranslation('common');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  };

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const mimeType = file.type;
    const problem = avatarFileProblem(mimeType, file.size);
    if (problem || !isAvatarMimeType(mimeType)) {
      setError(new LocalizedError({ key: `common:avatar.problem.${problem ?? 'unsupported_type'}` }));
      return;
    }
    await run(async () => {
      const path = avatarObjectPath(target, crypto.randomUUID(), mimeType);
      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKETS.avatars)
        .upload(path, file, { contentType: file.type, upsert: false });
      // Pictures a church uploads for its people count against its storage.
      if (uploadError) throw path.startsWith('orgs/') ? await explainStorageUploadError(uploadError) : uploadError;
      const { data } = supabase.storage.from(STORAGE_BUCKETS.avatars).getPublicUrl(path);
      await onChange(data.publicUrl);
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={name} url={url} size="lg" />
        <label className="button inline-flex h-9 cursor-pointer items-center gap-2 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-sm shadow-slate-900/5 ring-1 ring-inset ring-slate-300 transition hover:bg-slate-50 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-500 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800">
          <Icon name="upload" className="size-4" />
          {busy ? t('avatar.uploading') : url ? t('avatar.change') : t('avatar.upload')}
          <input
            type="file"
            accept={AVATAR_MIME_TYPES.join(',')}
            className="sr-only"
            disabled={busy}
            onChange={(event) => void upload(event)}
          />
        </label>
        {url && (
          <Button type="button" variant="ghost" disabled={busy} onClick={() => void run(() => onChange(null))}>
            {t('avatar.remove')}
          </Button>
        )}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">{t('avatar.hint')}</p>
      <ErrorNotice error={error} />
    </div>
  );
};
