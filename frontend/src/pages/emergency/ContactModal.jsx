import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import { CONTACT_NAME_MAX_LENGTH, CONTACT_RELATIONSHIP_MAX_LENGTH } from '../../constants/emergency';
import { PHONE_MAX_LENGTH } from '../../constants/ui';
import { useFormFields } from '../../hooks/useFormFields';
import { useAddEmergencyContact, useUpdateEmergencyContact } from '../../hooks/useEmergency';

/** Adds a contact, or edits `contact` when one is given. */
export default function ContactModal({ contact, onClose }) {
  const addContact = useAddEmergencyContact();
  const updateContact = useUpdateEmergencyContact();
  const saveContact = contact ? updateContact : addContact;
  const { form, updateField } = useFormFields({
    contact_name: contact?.contact_name ?? '',
    contact_phone: contact?.contact_phone ?? '',
    relationship: contact?.relationship ?? '',
  });
  const [formError, setFormError] = useState('');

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
          <Input
            id="contact-name"
            label="Name"
            type="text"
            placeholder="e.g. Dr. Rao"
            maxLength={CONTACT_NAME_MAX_LENGTH}
            value={form.contact_name}
            onChange={updateField('contact_name')}
          />
          <div className="form-grid-2">
            <Input
              id="contact-phone"
              label="Phone"
              type="tel"
              placeholder="+91 98765 43210"
              maxLength={PHONE_MAX_LENGTH}
              value={form.contact_phone}
              onChange={updateField('contact_phone')}
            />
            <Input
              id="contact-relationship"
              label="Relationship"
              optional
              type="text"
              placeholder="e.g. Mother, Doctor"
              maxLength={CONTACT_RELATIONSHIP_MAX_LENGTH}
              value={form.relationship}
              onChange={updateField('relationship')}
            />
          </div>
        </fieldset>

        <Alert>{formError || saveContact.error?.message}</Alert>

        <FormActions
          onCancel={onClose}
          submitLabel={contact ? 'Save contact' : 'Add contact'}
          loading={saveContact.isPending}
        />
      </form>
    </Modal>
  );
}
