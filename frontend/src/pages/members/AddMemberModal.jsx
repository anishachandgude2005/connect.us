import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import { ACCOUNT_SETUP_LINK_DAYS } from '../../constants/members';
import { ROLES, ROLE_OPTIONS } from '../../constants/roles';
import { useAddFamilyMember } from '../../hooks/useFamily';
import { useFormFields } from '../../hooks/useFormFields';

function getAddMemberError({ fullName, email }) {
  if (!fullName.trim()) return 'Full name is required.';
  if (!email.trim()) return 'Email address is required.';
  return '';
}

/**
 * Admins add someone who has no Connect.us account yet. The API creates it inside the family and emails a
 * verification code and a set-password link. `onAdded(response)` reports whether that email went out.
 */
export default function AddMemberModal({ onAdded, onClose }) {
  const addMember = useAddFamilyMember();
  const { form, updateField } = useFormFields({ fullName: '', email: '', role: ROLES.member, relation: '' });
  const [formError, setFormError] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const error = getAddMemberError(form);
    setFormError(error);
    if (error) {
      addMember.reset();
      return;
    }
    addMember.mutate(
      { full_name: form.fullName.trim(), email: form.email.trim(), role: form.role, relation: form.relation.trim() },
      {
        onSuccess: (data) => {
          onAdded(data);
          onClose();
        },
      }
    );
  }

  return (
    <Modal title="Add a family member" onClose={onClose} busy={addMember.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="setup-fieldset" disabled={addMember.isPending}>
          <Input
            id="add-member-name"
            label="Full name"
            required
            type="text"
            autoComplete="off"
            maxLength={120}
            value={form.fullName}
            onChange={updateField('fullName')}
          />
          <Input
            id="add-member-email"
            label="Email address"
            required
            type="email"
            autoComplete="off"
            placeholder="name@example.com"
            hint="Already on Connect.us? Share your invitation code instead: they enter it under “Join a Family”."
            value={form.email}
            onChange={updateField('email')}
          />
          <div className="form-grid-2">
            <Select id="add-member-role" label="Role" options={ROLE_OPTIONS} value={form.role} onChange={updateField('role')} />
            <Input
              id="add-member-relation"
              label="Relation"
              optional
              type="text"
              placeholder="e.g. Father, Daughter"
              maxLength={60}
              value={form.relation}
              onChange={updateField('relation')}
            />
          </div>
        </fieldset>

        <Alert variant="info">
          We&apos;ll email them a verification code and a link to set their password. The link works for{' '}
          {ACCOUNT_SETUP_LINK_DAYS} days.
        </Alert>
        <Alert>{formError || addMember.error?.message}</Alert>

        <FormActions onCancel={onClose} submitLabel="Add member" loading={addMember.isPending} />
      </form>
    </Modal>
  );
}
