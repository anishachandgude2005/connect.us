import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { BLOOD_GROUPS, MEDICAL_NOTES_MAX_LENGTH } from '../../constants/emergency';
import { useSaveMyEmergencyProfile } from '../../hooks/useEmergency';

const NOTE_FIELDS = [
  { field: 'allergies', label: 'Allergies', placeholder: 'e.g. Penicillin, peanuts' },
  { field: 'medications', label: 'Current medications', placeholder: 'e.g. Metformin 500 mg twice a day' },
  { field: 'medical_conditions', label: 'Medical conditions', placeholder: 'e.g. Type 2 diabetes, asthma' },
];

export default function MedicalInfoModal({ profile, onClose }) {
  const saveProfile = useSaveMyEmergencyProfile();
  const [form, setForm] = useState({
    blood_group: profile.blood_group,
    allergies: profile.allergies,
    medications: profile.medications,
    medical_conditions: profile.medical_conditions,
  });
  const [formError, setFormError] = useState('');

  function updateField(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  }

  // The only form-level error is the missing blood group, so choosing one resolves it.
  function handleBloodGroupChange(event) {
    setFormError('');
    updateField('blood_group')(event);
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!form.blood_group) {
      saveProfile.reset();
      setFormError('Choose your blood group.');
      return;
    }
    setFormError('');
    saveProfile.mutate(
      {
        blood_group: form.blood_group,
        allergies: form.allergies.trim(),
        medications: form.medications.trim(),
        medical_conditions: form.medical_conditions.trim(),
      },
      { onSuccess: onClose }
    );
  }

  return (
    <Modal title="My medical information" onClose={onClose} busy={saveProfile.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="setup-fieldset" disabled={saveProfile.isPending}>
          <div className="form-group">
            <label className="form-label" htmlFor="emergency-blood-group">
              Blood group
            </label>
            <select
              id="emergency-blood-group"
              className="form-select"
              value={form.blood_group}
              onChange={handleBloodGroupChange}
            >
              <option value="" disabled>
                Select blood group
              </option>
              {BLOOD_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </div>
          {NOTE_FIELDS.map(({ field, label, placeholder }) => (
            <div key={field} className="form-group">
              <label className="form-label" htmlFor={`emergency-${field}`}>
                {label} <span className="muted-text">(optional)</span>
              </label>
              <textarea
                id={`emergency-${field}`}
                rows={2}
                className="form-textarea"
                placeholder={placeholder}
                maxLength={MEDICAL_NOTES_MAX_LENGTH}
                value={form[field]}
                onChange={updateField(field)}
              />
            </div>
          ))}
        </fieldset>

        <Alert>{formError || saveProfile.error?.message}</Alert>

        <div className="modal-footer">
          <Button variant="secondary" onClick={onClose} disabled={saveProfile.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={saveProfile.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
