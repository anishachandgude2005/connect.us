import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import { useCompleteMaintenanceRecord } from '../../hooks/useAppliances';
import { useFormFields } from '../../hooks/useFormFields';
import { formatDate, todayInputValue } from '../../utils/date';
import { toCompletionForm, toCompletionPayload, validateCompletionForm } from '../../utils/appliances';
import MaintenanceDetailsFields from './MaintenanceDetailsFields';

/** Records what actually happened; the fields start from what was planned. */
export default function CompleteMaintenanceModal({ record, onClose }) {
  const completeRecord = useCompleteMaintenanceRecord();
  const [formError, setFormError] = useState('');
  const { form, updateField } = useFormFields(() => toCompletionForm(record), () => setFormError(''));

  function handleSubmit(event) {
    event.preventDefault();
    const error = validateCompletionForm(form);
    setFormError(error);
    if (error) {
      completeRecord.reset();
      return;
    }
    completeRecord.mutate({ id: record.id, ...toCompletionPayload(form) }, { onSuccess: onClose });
  }

  return (
    <Modal title="Mark as done" onClose={onClose} busy={completeRecord.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <p className="confirm-message">
          {record.maintenance_type} planned for {formatDate(record.maintenance_date)}. Its task in Tasks is marked
          done too.
        </p>
        <fieldset className="setup-fieldset" disabled={completeRecord.isPending}>
          <Input
            id="completion-date"
            label="Done on"
            type="date"
            max={todayInputValue()}
            value={form.completion_date}
            onChange={updateField('completion_date')}
          />
          <MaintenanceDetailsFields idPrefix="completion" form={form} onFieldChange={updateField} costLabel="Cost" />
        </fieldset>

        <Alert>{formError || completeRecord.error?.message}</Alert>

        <FormActions onCancel={onClose} submitLabel="Mark as done" loading={completeRecord.isPending} />
      </form>
    </Modal>
  );
}
