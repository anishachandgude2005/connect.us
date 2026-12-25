import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Textarea from '../../components/ui/Textarea';
import { useUpdateFamily } from '../../hooks/useFamily';
import { useFormFields } from '../../hooks/useFormFields';

export default function EditFamilyModal({ family, onClose }) {
  const updateFamily = useUpdateFamily();
  const { form, updateField } = useFormFields({
    name: family.name ?? '',
    city: family.city ?? '',
    description: family.description ?? '',
  });
  const [formError, setFormError] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      updateFamily.reset();
      setFormError('Family name is required.');
      return;
    }
    setFormError('');
    updateFamily.mutate(
      { name: form.name.trim(), city: form.city.trim(), description: form.description.trim() },
      { onSuccess: onClose }
    );
  }

  return (
    <Modal title="Update family details" onClose={onClose} busy={updateFamily.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="setup-fieldset" disabled={updateFamily.isPending}>
          <Input
            id="family-name"
            label="Family name"
            type="text"
            maxLength={120}
            value={form.name}
            onChange={updateField('name')}
          />
          <Input
            id="family-city"
            label="City"
            type="text"
            maxLength={100}
            value={form.city}
            onChange={updateField('city')}
          />
          <Textarea
            id="family-description"
            label="Household notes"
            maxLength={255}
            value={form.description}
            onChange={updateField('description')}
          />
        </fieldset>

        <Alert>{formError || updateFamily.error?.message}</Alert>

        <FormActions onCancel={onClose} submitLabel="Save details" loading={updateFamily.isPending} />
      </form>
    </Modal>
  );
}
