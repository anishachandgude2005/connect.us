import { useState } from 'react';
import '../../styles/Modules.css';
import { SettingsIcon, UsersIcon } from '../../components/Icons';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import ModuleBanner from '../../components/ui/ModuleBanner';
import PanelHeader from '../../components/ui/PanelHeader';
import RequiredMark from '../../components/ui/RequiredMark';
import { ROLE_BADGE_VARIANT } from '../../constants/roles';
import { PHONE_MAX_LENGTH } from '../../constants/ui';
import { useFormFields } from '../../hooks/useFormFields';
import { useUpdateProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { todayInputValue } from '../../utils/date';

function toForm(user) {
  return {
    full_name: user?.full_name ?? '',
    phone: user?.phone ?? '',
    date_of_birth: user?.date_of_birth ?? '',
    relation: user?.relation ?? '',
  };
}

export default function ProfilePage() {
  const { user } = useSession();
  const updateProfile = useUpdateProfile();
  const { form, updateField } = useFormFields(() => toForm(user), () => {
    if (updateProfile.isSuccess) updateProfile.reset();
  });
  const [formError, setFormError] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    if (!form.full_name.trim()) {
      updateProfile.reset();
      setFormError('Full name is required.');
      return;
    }
    setFormError('');
    updateProfile.mutate({
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      date_of_birth: form.date_of_birth,
      relation: form.relation.trim(),
    });
  }

  return (
    <div className="module-page">
      <ModuleBanner
        icon={SettingsIcon}
        eyebrow="MY PROFILE"
        title={user?.full_name}
        description="Keep your details current. Your family sees them in the members directory."
        actions={<Badge variant={ROLE_BADGE_VARIANT[user?.role]}>{user?.role}</Badge>}
      />

      <Card className="table-panel">
        <PanelHeader icon={UsersIcon} title="Personal details" subtitle="Shown to your family in the members directory." />
        <form className="profile-form" onSubmit={handleSubmit} noValidate>
          <fieldset className="setup-fieldset" disabled={updateProfile.isPending}>
            <p className="form-required-note">
              Fields marked <RequiredMark /> are required.
            </p>
            <div className="form-grid-2">
              <Input
                id="profile-name"
                label="Full name"
                required
                type="text"
                autoComplete="name"
                maxLength={120}
                value={form.full_name}
                onChange={updateField('full_name')}
              />
              <div className="form-group">
                <span className="form-label">Email address</span>
                <p className="readonly-field">{user?.email}</p>
              </div>
            </div>
            <div className="form-grid-2">
              <Input
                id="profile-phone"
                label="Phone"
                type="tel"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                maxLength={PHONE_MAX_LENGTH}
                value={form.phone}
                onChange={updateField('phone')}
              />
              <Input
                id="profile-dob"
                label="Date of birth"
                type="date"
                max={todayInputValue()}
                value={form.date_of_birth}
                onChange={updateField('date_of_birth')}
              />
            </div>
            <Input
              id="profile-relation"
              label="Relation in the family"
              type="text"
              placeholder="e.g. Father, Daughter"
              maxLength={60}
              value={form.relation}
              onChange={updateField('relation')}
            />
          </fieldset>

          <Alert>{formError || updateProfile.error?.message}</Alert>
          {updateProfile.isSuccess && <Alert variant="info">Your profile has been saved.</Alert>}

          <FormActions
            submitLabel={updateProfile.isPending ? 'Saving…' : 'Save profile'}
            loading={updateProfile.isPending}
          />
        </form>
      </Card>
    </div>
  );
}
