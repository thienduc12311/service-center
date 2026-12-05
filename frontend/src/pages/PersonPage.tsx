import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarSharingCard } from '../components/people/CalendarSharingCard';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ORG_ROLES, type CreatePersonInput, type PersonDetail } from '@service-center/shared';
import { api } from '../lib/api';
import { usePerson, useInvalidateOrg } from '../hooks/queries';
import { PersonPolicyPanel } from '../components/PersonPolicyPanel';
import { Badge, Button, ChoiceSelect, CopyButton, ErrorNotice, PageHeader, Select, SkeletonList, useConfirmDialog } from '../components/ui';
import { Icon, type IconName } from '../components/icons';
import { RosterHistoryPanel } from '../components/people/RosterHistoryPanel';
import { useAuth } from '../providers/AuthProvider';
import { AvatarUpload } from '../components/AvatarUpload';
import { PersonLanguageField, personLanguageInput, useFormatters } from '../i18n';

/** Editable state for the add/edit person form — a superset of `CreatePersonInput` with '' standing in for unset. */
interface PersonFormState {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  phone_carrier: string;
  address_line1: string;
  address_line2: string;
  city: string;
  state_province: string;
  postal_code: string;
  country: string;
  campus: string;
  person_type: 'adult' | 'child';
  gender: '' | 'male' | 'female';
  birthdate: string;
  marital_status: string;
  anniversary_date: string;
  school: string;
  medical_note: string;
  /** '' = Automatic. */
  preferred_language: string;
}

const PERSON_TYPES: readonly PersonFormState['person_type'][] = ['adult', 'child'];
const GENDER_OPTIONS: readonly PersonFormState['gender'][] = ['', 'male', 'female'];

/** Archive (true) or restore (false) one person. */
interface ArchiveVariables {
  id: string;
  archived: boolean;
}

const emptyForm: PersonFormState = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  phone_carrier: '',
  address_line1: '',
  address_line2: '',
  city: '',
  state_province: '',
  postal_code: '',
  country: '',
  campus: '',
  person_type: 'adult',
  gender: '',
  birthdate: '',
  marital_status: '',
  anniversary_date: '',
  school: '',
  medical_note: '',
  preferred_language: '',
};

const formFromDetail = (person: PersonDetail): PersonFormState => ({
  first_name: person.first_name,
  last_name: person.last_name ?? '',
  email: person.email ?? '',
  phone: person.phone ?? '',
  phone_carrier: person.phone_carrier ?? '',
  address_line1: person.address_line1 ?? '',
  address_line2: person.address_line2 ?? '',
  city: person.city ?? '',
  state_province: person.state_province ?? '',
  postal_code: person.postal_code ?? '',
  country: person.country ?? '',
  campus: person.campus ?? '',
  person_type: person.person_type,
  gender: person.gender ?? '',
  birthdate: person.birthdate ?? '',
  marital_status: person.marital_status ?? '',
  anniversary_date: person.anniversary_date ?? '',
  school: person.school ?? '',
  medical_note: person.medical_note ?? '',
  preferred_language: person.preferred_language ?? '',
});

const toInput = (form: PersonFormState): CreatePersonInput => ({
  first_name: form.first_name.trim(),
  last_name: form.last_name.trim() || null,
  email: form.email.trim() || null,
  phone: form.phone.trim() || null,
  phone_carrier: form.phone_carrier.trim() || null,
  address_line1: form.address_line1.trim() || null,
  address_line2: form.address_line2.trim() || null,
  city: form.city.trim() || null,
  state_province: form.state_province.trim() || null,
  postal_code: form.postal_code.trim() || null,
  country: form.country.trim() || null,
  campus: form.campus.trim() || null,
  person_type: form.person_type,
  gender: form.gender === '' ? null : form.gender,
  birthdate: form.birthdate || null,
  marital_status: form.marital_status.trim() || null,
  anniversary_date: form.anniversary_date || null,
  school: form.school.trim() || null,
  medical_note: form.medical_note.trim() || null,
  ...personLanguageInput(form.preferred_language),
});

interface FieldProps {
  id: string;
  label: string;
  children: ReactNode;
}

const Field = ({ id, label, children }: FieldProps) => (
  <div>
    <label className="label" htmlFor={id}>
      {label}
    </label>
    {children}
  </div>
);

interface FormSectionProps {
  title: string;
  icon: IconName;
  description?: ReactNode;
  children: ReactNode;
}

/** One titled group of the person form, as its own card. */
const FormSection = ({ title, icon, description, children }: FormSectionProps) => (
  <section className="card overflow-hidden">
    <div className="flex items-start gap-3 border-b border-app-border px-5 py-4">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
        <Icon name={icon} className="size-4" />
      </span>
      <div className="min-w-0">
        <h2 className="font-semibold text-slate-900 dark:text-white">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{description}</p>}
      </div>
    </div>
    <div className="space-y-4 p-5">{children}</div>
  </section>
);

export const PersonPage = () => {
  const { t } = useTranslation(['people', 'common']);
  const f = useFormatters();
  const { personId } = useParams();
  const navigate = useNavigate();
  const invalidate = useInvalidateOrg();
  const isNew = !personId;
  const person = usePerson(personId);

  const [form, setForm] = useState<PersonFormState>(emptyForm);
  const set = <K extends keyof PersonFormState>(key: K, value: PersonFormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    if (person.data) setForm(formFromDetail(person.data));
  }, [person.data]);

  const save = useMutation({
    mutationFn: () =>
      personId ? api.updatePerson(personId, toInput(form)) : api.createPerson(toInput(form)),
    onSuccess: async (saved) => {
      await invalidate();
      if (isNew) navigate(`/people/${saved.id}`, { replace: true });
    },
  });

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);

  useEffect(() => {
    if (person.data) setInviteEmail(person.data.email ?? '');
  }, [person.data]);

  const { canAnywhere, organizationId, isAdmin, user } = useAuth();
  const canManage = canAnywhere('people.manage');
  const saveAvatar = async (avatarUrl: string | null) => {
    if (!personId) return;
    await api.updatePerson(personId, { avatar_url: avatarUrl });
    await Promise.all([invalidate(), person.refetch()]);
  };
  const canSeeHistory = canManage || canAnywhere('people.view_private');
  // Reversible: history stays, pickers and new requests leave them out.
  const archive = useMutation({
    mutationFn: ({ id, archived }: ArchiveVariables) => (archived ? api.archivePerson(id) : api.restorePerson(id)),
    onSuccess: async () => {
      await invalidate();
      await person.refetch();
    },
  });

  const invite = useMutation({
    mutationFn: (id: string) => api.invitePerson(id, { email: inviteEmail || undefined, role: inviteRole }),
    onSuccess: async (result) => {
      await invalidate();
      await person.refetch();
      setInviteUrl(result.invited ? result.invite_url : null);
    },
  });

  // Frees the email for a new invitation (see DELETE /people/:id).
  const remove = useMutation({
    mutationFn: (id: string) => api.deletePerson(id),
    onSuccess: async () => {
      await invalidate();
      navigate('/people', { replace: true });
    },
  });
  const confirm = useConfirmDialog();

  if (!isNew && person.isLoading) return <SkeletonList rows={4} />;

  const hasLogin = Boolean(person.data?.profile_id);
  const isSelf = hasLogin && person.data?.profile_id === user?.profile.id;
  const personName = [person.data?.first_name, person.data?.last_name].filter(Boolean).join(' ') || t('person.editTitle');
  const confirmRemove = () => {
    void confirm.ask({
      title: t('person.delete.title', { name: personName }),
      message: t('person.delete.message'),
      confirmLabel: t('person.delete.submit'),
      tone: 'danger',
      icon: 'trash',
      onConfirm: () => {
        if (personId) remove.mutate(personId);
      },
    });
  };

  return (
    <div>
      <PageHeader
        back={{ to: '/people', label: t('list.title') }}
        title={isNew ? t('person.addTitle') : (form.first_name || t('person.editTitle'))}
        subtitle={
          isNew
            ? t('person.addSubtitle')
            : person.data?.archived_at
              ? t('person.archivedSubtitle')
              : undefined
        }
        actions={
          !isNew &&
          canManage && (
            <div className="flex items-center gap-2">
              {person.data?.archived_at && <Badge tone="bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25">{t('person.archived')}</Badge>}
              <Button
                variant="secondary"
                loading={archive.isPending}
                onClick={() => archive.mutate({ id: personId, archived: !person.data?.archived_at })}
              >
                {person.data?.archived_at ? t('common:actions.restore') : t('common:actions.archive')}
              </Button>
              {isAdmin && !isSelf && (
                <Button variant="danger" icon="trash" loading={remove.isPending} onClick={confirmRemove}>
                  {t('person.delete.action')}
                </Button>
              )}
            </div>
          )
        }
      />
      <div className="mb-4 empty:hidden">
        <ErrorNotice error={archive.error ?? remove.error} />
      </div>

      <div className={`grid grid-cols-1 gap-6 ${isNew ? 'max-w-3xl' : 'lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start'}`}>
      <form
        className="min-w-0 space-y-6"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <FormSection icon="person" title={t('person.sections.basic')}>
          {!isNew && personId && organizationId && canManage && (
            <AvatarUpload
              name={[form.first_name, form.last_name].filter(Boolean).join(' ')}
              url={person.data?.avatar_url}
              target={{ kind: 'person', organizationId, personId }}
              onChange={saveAvatar}
            />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="first-name" label={t('person.fields.firstName')}>
              <input
                id="first-name"
                className="input"
                value={form.first_name}
                onChange={(e) => set('first_name', e.target.value)}
                required
              />
            </Field>
            <Field id="last-name" label={t('person.fields.lastName')}>
              <input id="last-name" className="input" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} />
            </Field>
            <Field id="person-type" label={t('person.fields.type')}>
              <ChoiceSelect
                id="person-type"
                className="input"
                value={form.person_type}
                options={PERSON_TYPES}
                optionLabel={(value) => t(`person.personType.${value}`)}
                onChange={(value) => set('person_type', value)}
              />
            </Field>
            <Field id="gender" label={t('person.fields.gender')}>
              <ChoiceSelect
                id="gender"
                className="input"
                value={form.gender}
                options={GENDER_OPTIONS}
                optionLabel={(value) => (value === '' ? t('person.gender.notSet') : t(`person.gender.${value}`))}
                onChange={(value) => set('gender', value)}
              />
            </Field>
            <PersonLanguageField
              id="preferred-language"
              value={form.preferred_language}
              onChange={(value) => set('preferred_language', value)}
            />
            <Field id="birthdate" label={t('person.fields.birthdate')}>
              <input
                id="birthdate"
                type="date"
                className="input"
                value={form.birthdate}
                onChange={(e) => set('birthdate', e.target.value)}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection
          icon="mail"
          title={t('person.sections.contact')}
          description={hasLogin ? t('person.loginManagedHint') : undefined}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="email" label={t('person.fields.email')}>
              <input
                id="email"
                type="email"
                className="input"
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
                disabled={hasLogin}
              />
            </Field>
            <Field id="phone" label={t('person.fields.phone')}>
              <input id="phone" className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} disabled={hasLogin} />
            </Field>
            <Field id="phone-carrier" label={t('person.fields.phoneCarrier')}>
              <input
                id="phone-carrier"
                className="input"
                value={form.phone_carrier}
                onChange={(e) => set('phone_carrier', e.target.value)}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection icon="mapPin" title={t('person.sections.address')}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="address1" label={t('person.fields.address1')}>
              <input id="address1" className="input" value={form.address_line1} onChange={(e) => set('address_line1', e.target.value)} />
            </Field>
            <Field id="address2" label={t('person.fields.address2')}>
              <input id="address2" className="input" value={form.address_line2} onChange={(e) => set('address_line2', e.target.value)} />
            </Field>
            <Field id="city" label={t('person.fields.city')}>
              <input id="city" className="input" value={form.city} onChange={(e) => set('city', e.target.value)} />
            </Field>
            <Field id="state" label={t('person.fields.state')}>
              <input id="state" className="input" value={form.state_province} onChange={(e) => set('state_province', e.target.value)} />
            </Field>
            <Field id="postal" label={t('person.fields.postalCode')}>
              <input id="postal" className="input" value={form.postal_code} onChange={(e) => set('postal_code', e.target.value)} />
            </Field>
            <Field id="country" label={t('person.fields.country')}>
              <input id="country" className="input" value={form.country} onChange={(e) => set('country', e.target.value)} />
            </Field>
          </div>
        </FormSection>

        <FormSection icon="info" title={t('person.sections.other')}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="campus" label={t('person.fields.campus')}>
              <input id="campus" className="input" value={form.campus} onChange={(e) => set('campus', e.target.value)} />
            </Field>
            <Field id="school" label={t('person.fields.school')}>
              <input id="school" className="input" value={form.school} onChange={(e) => set('school', e.target.value)} />
            </Field>
            <Field id="marital-status" label={t('person.fields.maritalStatus')}>
              <input
                id="marital-status"
                className="input"
                value={form.marital_status}
                onChange={(e) => set('marital_status', e.target.value)}
              />
            </Field>
            <Field id="anniversary" label={t('person.fields.anniversary')}>
              <input
                id="anniversary"
                type="date"
                className="input"
                value={form.anniversary_date}
                onChange={(e) => set('anniversary_date', e.target.value)}
              />
            </Field>
          </div>
          <Field id="medical-note" label={t('person.fields.medicalNote')}>
            <textarea
              id="medical-note"
              className="input min-h-24"
              value={form.medical_note}
              onChange={(e) => set('medical_note', e.target.value)}
            />
          </Field>
        </FormSection>

        <ErrorNotice error={save.error} />

        <div className="sticky bottom-0 z-10 -mx-1 flex justify-end gap-2 border-t border-app-border bg-app-canvas/90 px-1 py-3 backdrop-blur">
          <Button type="button" variant="secondary" onClick={() => navigate('/people')}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" loading={save.isPending}>
            {isNew ? t('person.addPerson') : t('common:actions.saveChanges')}
          </Button>
        </div>
      </form>

      {!isNew && (
      <aside className="min-w-0 space-y-6 lg:sticky lg:top-4">
      {/* F16: shown only to the person themselves or a roster manager (the server decides). */}
      {personId && <CalendarSharingCard personId={personId} />}

      {!hasLogin && !person.data?.archived_at && (
        <section className="card space-y-4 p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-200">
              <Icon name="mail" className="size-4" />
            </span>
            <div className="min-w-0">
            <h2 className="font-semibold text-slate-900 dark:text-white">{t('person.invite.title')}</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {person.data?.pending_invitation
                ? t('person.invite.sentTo', { email: person.data.pending_invitation.email, date: f.date(person.data.pending_invitation.expires_at, 'medium') })
                : t('person.invite.explainer')}
            </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4">
            <Field id="invite-email" label={t('person.invite.sendTo')}>
              <input
                id="invite-email"
                type="email"
                className="input"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
              />
            </Field>
            <Field id="invite-role" label={t('person.invite.role')}>
              <Select
                id="invite-role"
                value={inviteRole}
                onChange={setInviteRole}
                options={ORG_ROLES.filter((r) => r !== 'owner').map((r) => ({ value: r, label: t(`common:roles.${r}`) }))}
              />
            </Field>
          </div>

          <ErrorNotice error={invite.error} />

          {inviteUrl && (
            <div className="surface-inset space-y-2 p-3 text-sm">
              <span className="block text-slate-600 dark:text-slate-300">{t('person.invite.shareHint')}</span>
              <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-2.5 py-1.5 font-mono text-xs ring-1 ring-slate-200 dark:bg-slate-950 dark:ring-white/10">{inviteUrl}</code>
              <CopyButton value={inviteUrl} />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="button" icon="mail" className="w-full sm:w-auto lg:w-full" loading={invite.isPending} onClick={() => invite.mutate(personId)} disabled={!inviteEmail}>
              {person.data?.pending_invitation ? t('person.invite.resend') : t('person.invite.send')}
            </Button>
          </div>
        </section>
      )}
      </aside>
      )}
      </div>

      {!isNew && personId && (
        <div className="mt-6">
          <PersonPolicyPanel personId={personId} profileId={person.data?.profile_id ?? null} />
        </div>
      )}

      {!isNew && personId && canSeeHistory && (
        <div className="mt-6">
          <RosterHistoryPanel personId={personId} />
        </div>
      )}
      {confirm.dialog}
    </div>
  );
};
