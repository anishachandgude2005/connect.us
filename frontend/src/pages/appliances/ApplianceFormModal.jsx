import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import {
  APPLIANCE_NAME_MAX_LENGTH,
  BRAND_MODEL_MAX_LENGTH,
  SERIAL_NUMBER_MAX_LENGTH,
} from '../../constants/appliances';
import { NOTES_MAX_LENGTH } from '../../constants/ui';
import { useCreateAppliance, useUpdateAppliance } from '../../hooks/useAppliances';
import { todayInputValue } from '../../utils/date';
import { toApplianceForm, toAppliancePayload, validateApplianceForm } from '../../utils/appliances';

/** Adds an appliance when `appliance` is null, otherwise edits it. */
export default function ApplianceFormModal({ appliance, onClose }) {
  const createAppliance = useCreateAppliance();
  const updateAppliance = useUpdateAppliance();
  const saveAppliance = appliance ? updateAppliance : createAppliance;
  const [form, setForm] = useState(() => toApplianceForm(appliance));
  const [formError, setFormError] = useState('');

  function updateField(field) {
    return (event) => {
      setFormError('');
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };
  }

  function handleSubmit(event) {
    event.preventDefault();
    const error = validateApplianceForm(form);
    setFormError(error);
    if (error) {
      saveAppliance.reset();
      return;
    }
    const details = toAppliancePayload(form);
    saveAppliance.mutate(appliance ? { id: appliance.id, ...details } : details, { onSuccess: onClose });
  }

  return (
    <Modal title={appliance ? 'Edit appliance' : 'Add appliance'} onClose={onClose} busy={saveAppliance.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="setup-fieldset" disabled={saveAppliance.isPending}>
          <div className="form-group">
            <label className="form-label" htmlFor="appliance-name">
              Name
            </label>
            <input
              id="appliance-name"
              type="text"
              className="form-input"
              placeholder="e.g. Kitchen refrigerator"
              maxLength={APPLIANCE_NAME_MAX_LENGTH}
              value={form.name}
              onChange={updateField('name')}
            />
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="appliance-brand">
                Brand and model <span className="muted-text">(optional)</span>
              </label>
              <input
                id="appliance-brand"
                type="text"
                className="form-input"
                placeholder="e.g. LG GL-T292"
                maxLength={BRAND_MODEL_MAX_LENGTH}
                value={form.brand_model}
                onChange={updateField('brand_model')}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="appliance-serial">
                Serial number <span className="muted-text">(optional)</span>
              </label>
              <input
                id="appliance-serial"
                type="text"
                className="form-input"
                maxLength={SERIAL_NUMBER_MAX_LENGTH}
                value={form.serial_number}
                onChange={updateField('serial_number')}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="appliance-purchase-date">
                Purchase date <span className="muted-text">(optional)</span>
              </label>
              <input
                id="appliance-purchase-date"
                type="date"
                className="form-input"
                max={todayInputValue()}
                value={form.purchase_date}
                onChange={updateField('purchase_date')}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="appliance-warranty-end">
                Warranty ends <span className="muted-text">(optional)</span>
              </label>
              <input
                id="appliance-warranty-end"
                type="date"
                className="form-input"
                min={form.purchase_date || undefined}
                value={form.warranty_end_date}
                onChange={updateField('warranty_end_date')}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="appliance-amc-start">
                AMC starts <span className="muted-text">(optional)</span>
              </label>
              <input
                id="appliance-amc-start"
                type="date"
                className="form-input"
                value={form.amc_start_date}
                onChange={updateField('amc_start_date')}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="appliance-amc-end">
                AMC ends <span className="muted-text">(optional)</span>
              </label>
              <input
                id="appliance-amc-end"
                type="date"
                className="form-input"
                min={form.amc_start_date || undefined}
                value={form.amc_end_date}
                onChange={updateField('amc_end_date')}
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="appliance-notes">
              Notes <span className="muted-text">(optional)</span>
            </label>
            <textarea
              id="appliance-notes"
              rows={3}
              className="form-textarea"
              placeholder="e.g. Warranty card is in the kitchen drawer"
              maxLength={NOTES_MAX_LENGTH}
              value={form.notes}
              onChange={updateField('notes')}
            />
          </div>
        </fieldset>

        <Alert>{formError || saveAppliance.error?.message}</Alert>

        <div className="modal-footer">
          <Button variant="secondary" onClick={onClose} disabled={saveAppliance.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={saveAppliance.isPending}>
            {appliance ? 'Save changes' : 'Add appliance'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
