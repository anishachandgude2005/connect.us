import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { CONTACT_NAME_MAX_LENGTH, CONTACT_RELATIONSHIP_MAX_LENGTH } from '../../constants/emergency';
import { PHONE_MAX_LENGTH } from '../../constants/ui';
import { useAddEmergencyContact, useUpdateEmergencyContact } from '../../hooks/useEmergency';

/** Adds a contact, or edits `contact` when one is given. */
export default function ContactModal({ contact, onClose }) {
  const addContact = useAddEmergencyContact();
  const updateContact = useUpdateEmergencyContact();
  const saveContact = contact ? updateContact : addContact;
  const [form, setForm] = useState({
    contact_name: contact?.contact_name ?? '',
    contact_phone: contact?.contact_phone ?? '',
    relationship: contact?.relationship ?? '',
  });
  const [formError, setFormError] = useState('');

  function updateField(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!form.contact_name.trim() || !form.contact_phone.trim()) {
      saveContact.reset();
      setFormError('Enter the contact’s name and phone number.');
      return;
    }
    setFormError('');
    const details = {
      contact_name: form.contact_name.trim(),
      contact_phone: form.contact_phone.trim(),
      relationship: form.relationship.trim(),
    };
    saveContact.mutate(contact ? { id: contact.id, ...details } : details, { onSuccess: onClose });
  }

  return (
    <Modal title={contact ? 'Edit emergency contact' : 'Add emergency contact'} onClose={onClose} busy={saveContact.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="setup-fieldset" disabled={saveContact.isPending}>
          <div className="form-group">
            <label className="form-label" htmlFor="contact-name">
              Name
            </label>
            <input
              id="contact-name"
              type="text"
              className="form-input"
              placeholder="e.g. Dr. Rao"
              maxLength={CONTACT_NAME_MAX_LENGTH}
              value={form.contact_name}
              onChange={updateField('contact_name')}
            />
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="contact-phone">
                Phone
              </label>
              <input
                id="contact-phone"
                type="tel"
                className="form-input"
                placeholder="+91 98765 43210"
                maxLength={PHONE_MAX_LENGTH}
                value={form.contact_phone}
                onChange={updateField('contact_phone')}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="contact-relationship">
                Relationship <span className="muted-text">(optional)</span>
              </label>
              <input
                id="contact-relationship"
                type="text"
                className="form-input"
                placeholder="e.g. Mother, Doctor"
                maxLength={CONTACT_RELATIONSHIP_MAX_LENGTH}
                value={form.relationship}
                onChange={updateField('relationship')}
              />
            </div>
          </div>
        </fieldset>

        <Alert>{formError || saveContact.error?.message}</Alert>

        <div className="modal-footer">
          <Button variant="secondary" onClick={onClose} disabled={saveContact.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={saveContact.isPending}>
            {contact ? 'Save contact' : 'Add contact'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
