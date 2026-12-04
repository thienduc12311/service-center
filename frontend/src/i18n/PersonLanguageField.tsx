import { useTranslation } from 'react-i18next';
import { localeRegistry, type PreferredLanguage } from '@service-center/shared';
import { Select } from '../components/ui';

export interface PersonLanguageFieldProps {
  id: string;
  /** '' = Automatic, a code, or a code this client does not know (kept as is). */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/**
 * The manager's "Language / Ngôn ngữ" field on Person create/edit forms.
 * Saved with the rest of the form through the people.manage update; it can be
 * set before the Person has a login.
 */
export const PersonLanguageField = ({ id, value, onChange, disabled }: PersonLanguageFieldProps) => {
  const { t } = useTranslation();
  const unsupported = value !== '' && !localeRegistry.isSupported(value) ? value : null;
  return (
    <div>
      <label className="label" htmlFor={id}>
        {t('language.bilingualLabel')}
      </label>
      <Select
        id={id}
        value={value}
        onChange={onChange}
        disabled={disabled}
        aria-describedby={`${id}-hint`}
        options={[
          { value: '', label: t('language.automatic') },
          ...localeRegistry.options().map((option) => ({ value: option.code, label: option.label })),
          ...(unsupported ? [{ value: unsupported, label: t('language.unsupportedSaved', { code: unsupported }), disabled: true }] : []),
        ]}
      />
      <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
        {t('language.automaticHint')}
      </p>
    </div>
  );
};

/**
 * Form value → API field. A code this client does not support is left out
 * of the request so the saved value is preserved; '' clears to Automatic.
 */
export const personLanguageInput = (value: string): { preferred_language?: PreferredLanguage } =>
  value === '' ? { preferred_language: null } : localeRegistry.isSupported(value) ? { preferred_language: value } : {};
