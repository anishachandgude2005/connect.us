import { useState } from 'react';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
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
        <Button variant="secondary" onClick={() => setEditing(NEW_CONTACT)} disabled={!canAdd}>
          Add contact
        </Button>
      </div>

      {contacts.length > 0 && (
        <ul className="contact-list">
          {contacts.map((contact) => (
            <li key={contact.id} className="contact-row">
              <div>
                <div className="contact-name">
                  {contact.contact_name}
                  {contact.relationship && <span className="muted-text"> · {contact.relationship}</span>}
                </div>
                <a className="contact-phone" href={toTelHref(contact.contact_phone)}>
                  {contact.contact_phone}
                </a>
              </div>
              <span className="table-actions">
                <button type="button" className="btn-secondary" onClick={() => setEditing(contact)}>
                  Edit
                </button>
                <button type="button" className="btn-danger-soft" onClick={() => setRemoving(contact)}>
                  Remove
                </button>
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
