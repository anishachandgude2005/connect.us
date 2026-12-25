import { useState } from 'react';
import '../../styles/Modules.css';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { ROLE_BADGE_VARIANT } from '../../constants/roles';
import { PHONE_MAX_LENGTH } from '../../constants/ui';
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
  const [form, setForm] = useState(() => toForm(user));
  const [formError, setFormError] = useState('');

  function updateField(field) {
    return (event) => {
      if (updateProfile.isSuccess) updateProfile.reset();
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };
  }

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
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">MY PROFILE</div>
          <h2 className="module-banner-title">{user?.full_name}</h2>
          <p className="module-banner-sub">
            Keep your details current. Your family sees them in the members directory.
          </p>
        </div>
        <div className="module-banner-actions">
          <Badge variant={ROLE_BADGE_VARIANT[user?.role]}>{user?.role}</Badge>
        </div>
      </section>

      <section className="card">
        <form className="profile-form" onSubmit={handleSubmit} noValidate>
          <fieldset className="setup-fieldset" disabled={updateProfile.isPending}>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="profile-name">Full name</label>
                <input id="profile-name" type="text" autoComplete="name" className="form-input" maxLength={120} value={form.full_name} onChange={updateField('full_name')} />
              </div>
              <div className="form-group">
                <span className="form-label">Email address</span>
                <p className="readonly-field">{user?.email}</p>
              </div>
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="profile-phone">Phone</label>
                <input id="profile-phone" type="tel" autoComplete="tel" className="form-input" placeholder="+91 98765 43210" maxLength={PHONE_MAX_LENGTH} value={form.phone} onChange={updateField('phone')} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="profile-dob">Date of birth</label>
                <input id="profile-dob" type="date" className="form-input" max={todayInputValue()} value={form.date_of_birth} onChange={updateField('date_of_birth')} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="profile-relation">Relation in the family</label>
              <input id="profile-relation" type="text" className="form-input" placeholder="e.g. Father, Daughter" maxLength={60} value={form.relation} onChange={updateField('relation')} />
            </div>
          </fieldset>

          <Alert>{formError || updateProfile.error?.message}</Alert>
          {updateProfile.isSuccess && <Alert variant="info">Your profile has been saved.</Alert>}

          <div className="form-actions">
            <Button type="submit" loading={updateProfile.isPending}>
              {updateProfile.isPending ? 'Saving…' : 'Save profile'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
