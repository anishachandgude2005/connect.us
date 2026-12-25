import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import FilterPills from '../../components/ui/FilterPills';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import { MAINTENANCE_STATUS, MAINTENANCE_TYPES } from '../../constants/appliances';
import { useCreateMaintenanceRecord, useUpdateMaintenanceRecord } from '../../hooks/useAppliances';
import { useFormFields } from '../../hooks/useFormFields';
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
  const [formError, setFormError] = useState('');
  const { form, setForm, updateField } = useFormFields(() => toMaintenanceForm(record), () => setFormError(''));
  const isScheduled = form.status === MAINTENANCE_STATUS.scheduled;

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
            <Select
              id="maintenance-type"
              label="Type"
              options={MAINTENANCE_TYPES}
              value={form.maintenance_type}
              onChange={updateField('maintenance_type')}
            />
            <Input
              id="maintenance-date"
              label={DATE_LABEL[form.status]}
              type="date"
              max={isScheduled ? undefined : todayInputValue()}
              aria-describedby={isScheduled ? 'maintenance-task-hint' : undefined}
              value={form.date}
              onChange={updateField('date')}
            />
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

        <FormActions
          onCancel={onClose}
          submitLabel={record ? 'Save changes' : 'Add maintenance'}
          loading={saveRecord.isPending}
        />
      </form>
    </Modal>
  );
}
