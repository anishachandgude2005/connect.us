import { useState } from 'react';

/**
 * A form's field values. `updateField(name)` returns the change handler for that field; checkboxes store `checked`.
 * `onFieldChange` runs on every change, usually to clear a form-level error once the user edits again.
 */
export function useFormFields(initialForm, onFieldChange) {
  const [form, setForm] = useState(initialForm);

  function updateField(field) {
    return (event) => {
      const { type, checked, value } = event.target;
      onFieldChange?.(field);
      setForm((current) => ({ ...current, [field]: type === 'checkbox' ? checked : value }));
    };
  }

  return { form, setForm, updateField };
}
