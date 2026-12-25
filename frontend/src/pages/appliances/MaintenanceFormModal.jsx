import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import FilterPills from '../../components/ui/FilterPills';
import Modal from '../../components/ui/Modal';
import { MAINTENANCE_STATUS, MAINTENANCE_TYPES } from '../../constants/appliances';
import { useCreateMaintenanceRecord, useUpdateMaintenanceRecord } from '../../hooks/useAppliances';
import { todayInputValue } from '../../utils/date';
import { toMaintenanceForm, toMaintenancePayload, validateMaintenanceForm } from '../../utils/appliances';
import MaintenanceDetailsFields from './MaintenanceDetailsFields';

const KIND_OPTIONS = [
  { value: MAINTENANCE_STATUS.scheduled, label: 'Schedule a visit' },
  { value: MAINTENANCE_STATUS.completed, label: 'Log a past visit' },
];
const DATE_LABEL = {
  [MAINTENANCE_STATUS.scheduled]: 'Scheduled for',
  [MAINTENANCE_STATUS.completed]: 'Done on',
};
const COST_LABEL = {
  [MAINTENANCE_STATUS.scheduled]: 'Estimated cost',
  [MAINTENANCE_STATUS.completed]: 'Cost',
};

/** Adds a record to the appliance when `record` is null, otherwise edits it (status stays as it is). */
export default function MaintenanceFormModal({ applianceId, record, onClose }) {
  const createRecord = useCreateMaintenanceRecord();
  const updateRecord = useUpdateMaintenanceRecord();
  const saveRecord = record ? updateRecord : createRecord;
  const [form, setForm] = useState(() => toMaintenanceForm(record));
  const [formError, setFormError] = useState('');
  const isScheduled = form.status === MAINTENANCE_STATUS.scheduled;

  function updateField(field) {
    return (event) => {
      setFormError('');
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };
  }

  function handleKindChange(status) {
    setFormError('');
    setForm((current) => ({ ...current, status }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const error = validateMaintenanceForm(form);
    setFormError(error);
    if (error) {
      saveRecord.reset();
      return;
    }
    const details = toMaintenancePayload(form, record);
    saveRecord.mutate(record ? { id: record.id, ...details } : { applianceId, ...details }, { onSuccess: onClose });
  }

  return (
    <Modal title={record ? 'Edit maintenance' : 'Add maintenance'} onClose={onClose} busy={saveRecord.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="setup-fieldset" disabled={saveRecord.isPending}>
          {!record && (
            <div className="form-group">
              <FilterPills label="What are you adding?" options={KIND_OPTIONS} value={form.status} onChange={handleKindChange} />
            </div>
          )}
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="maintenance-type">
                Type
              </label>
              <select
                id="maintenance-type"
                className="form-select"
                value={form.maintenance_type}
                onChange={updateField('maintenance_type')}
              >
                {MAINTENANCE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="maintenance-date">
                {DATE_LABEL[form.status]}
              </label>
              <input
                id="maintenance-date"
                type="date"
                className="form-input"
                max={isScheduled ? undefined : todayInputValue()}
                aria-describedby={isScheduled ? 'maintenance-task-hint' : undefined}
                value={form.date}
                onChange={updateField('date')}
              />
            </div>
          </div>
          {isScheduled && (
            <p id="maintenance-task-hint" className="field-hint field-hint--section">
              A task for this visit goes to Tasks and follows it when you reschedule, complete or cancel it.
            </p>
          )}
          <MaintenanceDetailsFields
            idPrefix="maintenance"
            form={form}
            onFieldChange={updateField}
            costLabel={COST_LABEL[form.status]}
          />
        </fieldset>

        <Alert>{formError || saveRecord.error?.message}</Alert>

        <div className="modal-footer">
          <Button variant="secondary" onClick={onClose} disabled={saveRecord.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={saveRecord.isPending}>
            {record ? 'Save changes' : 'Add maintenance'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
