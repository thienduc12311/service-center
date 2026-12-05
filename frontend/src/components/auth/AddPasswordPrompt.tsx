import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isSocialOnlyAccount } from '../../lib/account-password';
import { useAuthUser, useRefreshAuthUser } from '../../hooks/useAuthUser';
import { Button, IconButton, Modal, Notice } from '../ui';
import { SetPasswordForm } from './SetPasswordForm';

const dismissedKey = (userId: string) => `service-center.add-password-dismissed.${userId}`;

const wasDismissed = (userId: string): boolean => {
  try {
    return localStorage.getItem(dismissedKey(userId)) === '1';
  } catch {
    return false;
  }
};

/**
 * Shown to an account that only signs in with Google: the mobile app has no
 * Google button yet (phase 1), so it needs a password there. Dismissible per
 * account and browser; Account settings → Sign-in methods keeps the option.
 * The form opens in place, so it also works on the no-church welcome page,
 * which cannot reach settings.
 */
export const AddPasswordPrompt = ({ className = '' }: { className?: string }) => {
  const { t } = useTranslation(['settings', 'common']);
  const user = useAuthUser();
  const refreshUser = useRefreshAuthUser();
  const [dismissed, setDismissed] = useState(false);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  const account = user.data;
  if (saved) {
    return <Notice tone="success" className={className}>{t('account.password.saved')}</Notice>;
  }
  if (!account || dismissed || !isSocialOnlyAccount(account) || wasDismissed(account.id)) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(dismissedKey(account.id), '1');
    } catch {
      // Hidden for this visit only.
    }
    setDismissed(true);
  };

  return (
    <>
      <Notice className={className}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1">{t('account.addPasswordPrompt.body')}</p>
          <div className="flex items-center gap-1">
            <Button size="sm" onClick={() => setOpen(true)}>{t('account.password.add')}</Button>
            <IconButton icon="close" label={t('account.addPasswordPrompt.dismiss')} onClick={dismiss} />
          </div>
        </div>
      </Notice>
      <Modal open={open} title={t('account.password.add')} onClose={() => setOpen(false)}>
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">{t('account.password.addHint')}</p>
        <SetPasswordForm
          email={account.email ?? null}
          onCancel={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            setSaved(true);
            void refreshUser();
          }}
        />
      </Modal>
    </>
  );
};
