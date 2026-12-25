import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { ROLE_OPTIONS } from '../../constants/roles';
import { useUpdateFamilyMember } from '../../hooks/useFamily';

/** Admins change another member's role and relation; personal details belong to the member's own profile. */
export default function EditMemberModal({ member, onClose }) {
  const updateMember = useUpdateFamilyMember();
  const [role, setRole] = useState(member.role);
  const [relation, setRelation] = useState(member.relation);

  function handleSubmit(event) {
    event.preventDefault();
    updateMember.mutate({ memberId: member.id, role, relation: relation.trim() }, { onSuccess: onClose });
  }

  return (
    <Modal title={`Edit ${member.full_name}`} onClose={onClose} busy={updateMember.isPending}>
      <form onSubmit={handleSubmit}>
        <fieldset className="setup-fieldset" disabled={updateMember.isPending}>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="member-role">
                Role
              </label>
              <select
                id="member-role"
                className="form-select"
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="member-relation">
                Relation
              </label>
              <input
                id="member-relation"
                type="text"
                className="form-input"
                placeholder="e.g. Father, Daughter"
                maxLength={60}
                value={relation}
                onChange={(event) => setRelation(event.target.value)}
              />
            </div>
          </div>
        </fieldset>

        <Alert>{updateMember.error?.message}</Alert>

        <div className="modal-footer">
          <Button variant="secondary" onClick={onClose} disabled={updateMember.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={updateMember.isPending}>
            Save changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
