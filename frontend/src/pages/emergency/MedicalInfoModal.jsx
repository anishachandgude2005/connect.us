import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import FormActions from '../../components/ui/FormActions';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import { BLOOD_GROUPS, MEDICAL_NOTES_MAX_LENGTH } from '../../constants/emergency';
import { useFormFields } from '../../hooks/useFormFields';
import { useSaveMyEmergencyProfile } from '../../hooks/useEmergency';

const NOTE_FIELDS = [
  { field: 'allergies', label: 'Allergies', placeholder: 'e.g. Penicillin, peanuts' },
  { field: 'medications', label: 'Current medications', placeholder: 'e.g. Metformin 500 mg twice a day' },
  { field: 'medical_conditions', label: 'Medical conditions', placeholder: 'e.g. Type 2 diabetes, asthma' },
];

export default function MedicalInfoModal({ profile, onClose }) {
  const saveProfile = useSaveMyEmergencyProfile();
  const { form, setForm, updateField } = useFormFields({
    blood_group: profile.blood_group,
    allergies: profile.allergies,
    medications: profile.medications,
    medical_conditions: profile.medical_conditions,
  });
  const [formError, setFormError] = useState('');

  // The only form-level error is the missing blood group, so choosing one resolves it.
  function handleBloodGroupChange(event) {
    setFormError('');
    setForm((current) => ({ ...current, blood_group: event.target.value }));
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
          <Select
            id="emergency-blood-group"
            label="Blood group"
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
          </Select>
          {NOTE_FIELDS.map(({ field, label, placeholder }) => (
            <Textarea
              key={field}
              id={`emergency-${field}`}
              label={label}
              optional
              rows={2}
              placeholder={placeholder}
              maxLength={MEDICAL_NOTES_MAX_LENGTH}
              value={form[field]}
              onChange={updateField(field)}
            />
          ))}
        </fieldset>

        <Alert>{formError || saveProfile.error?.message}</Alert>

        <FormActions onCancel={onClose} submitLabel="Save" loading={saveProfile.isPending} />
      </form>
    </Modal>
  );
}
