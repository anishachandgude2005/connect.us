import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { useUpdateFamily } from '../../hooks/useFamily';

export default function EditFamilyModal({ family, onClose }) {
  const updateFamily = useUpdateFamily();
  const [form, setForm] = useState({
    name: family.name ?? '',
    city: family.city ?? '',
    description: family.description ?? '',
  });
  const [formError, setFormError] = useState('');

  function updateField(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  }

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
          <div className="form-group">
            <label className="form-label" htmlFor="family-name">
              Family name
            </label>
            <input
              id="family-name"
              type="text"
              className="form-input"
              maxLength={120}
              value={form.name}
              onChange={updateField('name')}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="family-city">
              City
            </label>
            <input
              id="family-city"
              type="text"
              className="form-input"
              maxLength={100}
              value={form.city}
              onChange={updateField('city')}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="family-description">
              Household notes
            </label>
            <textarea
              id="family-description"
              rows={3}
              className="form-textarea"
              maxLength={255}
              value={form.description}
              onChange={updateField('description')}
            />
          </div>
        </fieldset>

        <Alert>{formError || updateFamily.error?.message}</Alert>

        <div className="modal-footer">
          <Button variant="secondary" onClick={onClose} disabled={updateFamily.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={updateFamily.isPending}>
            Save details
          </Button>
        </div>
      </form>
    </Modal>
  );
}
