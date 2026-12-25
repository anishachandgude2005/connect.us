import Alert from '../../components/ui/Alert';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import { ROLE_OPTIONS } from '../../constants/roles';
import { useUpdateFamilyMember } from '../../hooks/useFamily';
import { useFormFields } from '../../hooks/useFormFields';

/** Admins change another member's role and relation; personal details belong to the member's own profile. */
export default function EditMemberModal({ member, onClose }) {
  const updateMember = useUpdateFamilyMember();
  const { form, updateField } = useFormFields({ role: member.role, relation: member.relation });

  function handleSubmit(event) {
    event.preventDefault();
    updateMember.mutate({ memberId: member.id, role: form.role, relation: form.relation.trim() }, { onSuccess: onClose });
  }

  return (
    <Modal title={`Edit ${member.full_name}`} onClose={onClose} busy={updateMember.isPending}>
      <form onSubmit={handleSubmit}>
        <fieldset className="setup-fieldset" disabled={updateMember.isPending}>
          <div className="form-grid-2">
            <Select
              id="member-role"
              label="Role"
              options={ROLE_OPTIONS}
              value={form.role}
              onChange={updateField('role')}
            />
            <Input
              id="member-relation"
              label="Relation"
              type="text"
              placeholder="e.g. Father, Daughter"
              maxLength={60}
              value={form.relation}
              onChange={updateField('relation')}
            />
          </div>
        </fieldset>

        <Alert>{updateMember.error?.message}</Alert>

        <FormActions onCancel={onClose} submitLabel="Save changes" loading={updateMember.isPending} />
      </form>
    </Modal>
  );
}
