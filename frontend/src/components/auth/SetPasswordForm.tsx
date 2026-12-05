import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isAuthError } from '@supabase/supabase-js';
import { LocalizedError, MIN_PASSWORD_LENGTH, newPasswordError } from '@service-center/shared';
import { supabase } from '../../lib/supabase';
import { localizeAuthError } from '../../pages/LoginPage';
import { Button, ErrorNotice } from '../ui';

interface SetPasswordFormProps {
  /** The login's email, where Supabase sends the confirmation code. */
  email: string | null;
  onSaved: () => void;
  onCancel?: () => void;
}

/**
 * Adds or changes the signed-in login's password. When Supabase's "secure
 * password change" asks for proof (`reauthentication_needed`), it emails a
 * one-time code and the form asks for it before saving.
 */
export const SetPasswordForm = ({ email, onSaved, onCancel }: SetPasswordFormProps) => {
  const { t } = useTranslation(['settings', 'auth', 'common']);
  const id = useId();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [code, setCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const problem = newPasswordError(password, confirmation);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
        ...(needsCode ? { nonce: code.trim() } : {}),
        // Supabase adds no email identity for a password set later; remember it for the UI.
        data: { password_set: true },
      });
      if (updateError) throw updateError;
      onSaved();
    } catch (err) {
      if (isAuthError(err) && err.code === 'reauthentication_needed') {
        const { error: sendError } = await supabase.auth.reauthenticate();
        if (sendError) setError(localizeAuthError(sendError, 'setPassword'));
        else setNeedsCode(true);
      } else if (isAuthError(err) && err.code === 'reauthentication_not_valid') {
        setError(new LocalizedError({ key: 'settings:account.password.codeInvalid' }));
      } else {
        setError(localizeAuthError(err, 'setPassword'));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <div>
        <label className="label" htmlFor={`${id}-password`}>{t('settings:account.password.newPassword')}</label>
        <input
          id={`${id}-password`}
          type="password"
          className="input h-11"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-confirm`}>{t('auth:login.fields.confirmPassword')}</label>
        <input
          id={`${id}-confirm`}
          type="password"
          className="input h-11"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
      </div>
      {needsCode && (
        <div>
          <p className="mb-2 text-sm text-slate-600 dark:text-slate-300">{t('settings:account.password.codeSent', { email: email ?? '' })}</p>
          <label className="label" htmlFor={`${id}-code`}>{t('settings:account.password.code')}</label>
          <input
            id={`${id}-code`}
            className="input h-11 tracking-widest"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            required
          />
        </div>
      )}
      <ErrorNotice error={error} />
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && <Button variant="secondary" onClick={onCancel}>{t('common:actions.cancel')}</Button>}
        <Button type="submit" loading={busy}>{t('settings:account.password.save')}</Button>
      </div>
    </form>
  );
};
