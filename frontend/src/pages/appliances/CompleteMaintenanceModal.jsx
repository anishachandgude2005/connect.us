import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { useCompleteMaintenanceRecord } from '../../hooks/useAppliances';
import { formatDate, todayInputValue } from '../../utils/date';
import { toCompletionForm, toCompletionPayload, validateCompletionForm } from '../../utils/appliances';
import MaintenanceDetailsFields from './MaintenanceDetailsFields';

/** Records what actually happened; the fields start from what was planned. */
export default function CompleteMaintenanceModal({ record, onClose }) {
  const completeRecord = useCompleteMaintenanceRecord();
  const [form, setForm] = useState(() => toCompletionForm(record));
  const [formError, setFormError] = useState('');

  function updateField(field) {
    return (event) => {
      setFormError('');
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };
  }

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
          <div className="form-group">
            <label className="form-label" htmlFor="completion-date">
              Done on
            </label>
            <input
              id="completion-date"
              type="date"
              className="form-input"
              max={todayInputValue()}
              value={form.completion_date}
              onChange={updateField('completion_date')}
            />
          </div>
          <MaintenanceDetailsFields idPrefix="completion" form={form} onFieldChange={updateField} costLabel="Cost" />
        </fieldset>

        <Alert>{formError || completeRecord.error?.message}</Alert>

        <div className="modal-footer">
          <Button variant="secondary" onClick={onClose} disabled={completeRecord.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={completeRecord.isPending}>
            Mark as done
          </Button>
        </div>
      </form>
    </Modal>
  );
}
