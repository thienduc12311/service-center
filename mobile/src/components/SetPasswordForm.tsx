import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { isAuthError } from '@supabase/supabase-js';
import { LocalizedError, newPasswordError } from '@service-center/shared';
import { supabase } from '../lib/supabase';
import { localizeAuthError } from '../lib/auth-errors';
import type { Theme } from '../lib/theme';
import { useThemedStyles } from '../lib/useTheme';
import { Button, ErrorNotice, Field } from './ui';

interface SetPasswordFormProps {
  /** The login's email, where Supabase sends the confirmation code. */
  email: string | null;
  onSaved: () => void;
  onCancel: () => void;
}

/**
 * Adds or changes the signed-in login's password (as on the web). When
 * Supabase's "secure password change" asks for proof
 * (`reauthentication_needed`), it emails a one-time code and the form asks
 * for it before saving.
 */
export const SetPasswordForm = ({ email, onSaved, onCancel }: SetPasswordFormProps) => {
  const { t } = useTranslation(['settings', 'auth', 'common']);
  const styles = useThemedStyles(makeStyles);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [code, setCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const save = async (): Promise<void> => {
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
    <View style={styles.form}>
      <Field
        label={t('settings:account.password.newPassword')}
        value={password}
        onChangeText={setPassword}
        placeholder="••••••••"
        secureTextEntry
        autoComplete="new-password"
      />
      <Field
        label={t('auth:login.fields.confirmPassword')}
        value={confirmation}
        onChangeText={setConfirmation}
        placeholder="••••••••"
        secureTextEntry
        autoComplete="new-password"
      />
      {needsCode ? (
        <>
          <Text style={styles.hint}>{t('settings:account.password.codeSent', { email: email ?? '' })}</Text>
          <Field
            label={t('settings:account.password.code')}
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
          />
        </>
      ) : null}
      <ErrorNotice error={error} />
      <Button title={t('settings:account.password.save')} onPress={() => void save()} loading={busy} />
      <Button variant="secondary" title={t('common:actions.cancel')} onPress={onCancel} disabled={busy} />
    </View>
  );
};

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    form: { gap: theme.space.md },
    hint: { ...theme.type.bodySmall, color: theme.color.inkMuted },
  });
