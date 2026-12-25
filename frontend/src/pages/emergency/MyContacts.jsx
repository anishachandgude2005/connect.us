import { useState } from 'react';
import { PencilIcon, PlusIcon, TrashIcon } from '../../components/Icons';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import IconButton from '../../components/ui/IconButton';
import { useRemoveEmergencyContact } from '../../hooks/useEmergency';
import { toTelHref } from '../../utils/format';
import ContactModal from './ContactModal';

// `editing`: null when closed, NEW_CONTACT when adding, or the contact being edited.
const NEW_CONTACT = 'new';

export default function MyContacts({ contacts, canAdd }) {
  const removeContact = useRemoveEmergencyContact();
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);

  function closeRemoveDialog() {
    setRemoving(null);
    removeContact.reset();
  }

  return (
    <div className="emergency-contacts">
      <div className="card-header-row">
        <div>
          <h4 className="subsection-title">Emergency contacts</h4>
          <p className="panel-subtitle">
            {canAdd ? 'People to call if something happens to you.' : 'Save your blood group first, then add the people to call.'}
          </p>
        </div>
        <Button
          variant="outlined"
          color="neutral"
          startIcon={PlusIcon}
          onClick={() => setEditing(NEW_CONTACT)}
          disabled={!canAdd}
        >
          Add contact
        </Button>
      </div>

      {contacts.length > 0 && (
        <ul className="contact-list">
          {contacts.map((contact) => (
            <li key={contact.id} className="contact-row">
              <Avatar name={contact.contact_name} size="small" />
              <div className="contact-row-text">
                <div className="contact-name">
                  {contact.contact_name}
                  {contact.relationship && <span className="muted-text"> · {contact.relationship}</span>}
                </div>
                <a className="contact-phone" href={toTelHref(contact.contact_phone)}>
                  {contact.contact_phone}
                </a>
              </div>
              <span className="table-actions">
                <IconButton icon={PencilIcon} label={`Edit ${contact.contact_name}`} onClick={() => setEditing(contact)} />
                <IconButton
                  icon={TrashIcon}
                  label={`Remove ${contact.contact_name}`}
                  color="danger"
                  onClick={() => setRemoving(contact)}
                />
              </span>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ContactModal contact={editing === NEW_CONTACT ? null : editing} onClose={() => setEditing(null)} />
      )}
      {removing && (
        <ConfirmDialog
          title="Remove emergency contact"
          message={`Remove ${removing.contact_name} from your emergency contacts?`}
          confirmLabel="Remove contact"
          onConfirm={() => removeContact.mutate(removing.id, { onSuccess: closeRemoveDialog })}
          onCancel={closeRemoveDialog}
          loading={removeContact.isPending}
          error={removeContact.error?.message}
        />
      )}
    </div>
  );
}
