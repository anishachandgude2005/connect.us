import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import { useDeleteFamily } from '../../hooks/useFamily';

// Mirrors the API's check: case and surrounding spaces don't matter.
function normalizeName(name) {
  return name.trim().toLocaleLowerCase();
}

/** Typing the family's name back confirms the deletion. On success the user moves on to create or join a family. */
export default function DeleteWorkspaceDialog({ family, onClose }) {
  const deleteFamily = useDeleteFamily();
  const [confirmName, setConfirmName] = useState('');
  const nameMatches = normalizeName(confirmName) === normalizeName(family.name);

  function handleSubmit(event) {
    event.preventDefault();
    if (nameMatches) deleteFamily.mutate(confirmName.trim());
  }

  return (
    <Modal title="Delete family workspace" onClose={onClose} busy={deleteFamily.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <p className="confirm-message delete-workspace-message">
          This permanently deletes <strong>{family.name}</strong> and everything in it: tasks, documents, appliances
          and their maintenance visits, purchase requests, events and notifications. Members who haven&apos;t set up
          their account yet are removed. Everyone else keeps their account and emergency details, and can create or
          join another family.
        </p>
        <Input
          id="delete-workspace-name"
          label={`Type “${family.name}” to confirm`}
          type="text"
          autoComplete="off"
          value={confirmName}
          onChange={(event) => setConfirmName(event.target.value)}
          disabled={deleteFamily.isPending}
        />
        <Alert>{deleteFamily.error?.message}</Alert>
        <FormActions
          onCancel={onClose}
          submitLabel="Delete workspace"
          submitColor="danger"
          submitDisabled={!nameMatches}
          loading={deleteFamily.isPending}
        />
      </form>
    </Modal>
  );
}
