import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Textarea from '../../components/ui/Textarea';
import {
  APPLIANCE_NAME_MAX_LENGTH,
  BRAND_MODEL_MAX_LENGTH,
  SERIAL_NUMBER_MAX_LENGTH,
} from '../../constants/appliances';
import { NOTES_MAX_LENGTH } from '../../constants/ui';
import { useCreateAppliance, useUpdateAppliance } from '../../hooks/useAppliances';
import { useFormFields } from '../../hooks/useFormFields';
import { todayInputValue } from '../../utils/date';
import { toApplianceForm, toAppliancePayload, validateApplianceForm } from '../../utils/appliances';

/** Adds an appliance when `appliance` is null, otherwise edits it. */
export default function ApplianceFormModal({ appliance, onClose }) {
  const createAppliance = useCreateAppliance();
  const updateAppliance = useUpdateAppliance();
  const saveAppliance = appliance ? updateAppliance : createAppliance;
  const [formError, setFormError] = useState('');
  const { form, updateField } = useFormFields(() => toApplianceForm(appliance), () => setFormError(''));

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
          <Input
            id="appliance-name"
            label="Name"
            type="text"
            placeholder="e.g. Kitchen refrigerator"
            maxLength={APPLIANCE_NAME_MAX_LENGTH}
            value={form.name}
            onChange={updateField('name')}
          />
          <div className="form-grid-2">
            <Input
              id="appliance-brand"
              label="Brand and model"
              optional
              type="text"
              placeholder="e.g. LG GL-T292"
              maxLength={BRAND_MODEL_MAX_LENGTH}
              value={form.brand_model}
              onChange={updateField('brand_model')}
            />
            <Input
              id="appliance-serial"
              label="Serial number"
              optional
              type="text"
              maxLength={SERIAL_NUMBER_MAX_LENGTH}
              value={form.serial_number}
              onChange={updateField('serial_number')}
            />
            <Input
              id="appliance-purchase-date"
              label="Purchase date"
              optional
              type="date"
              max={todayInputValue()}
              value={form.purchase_date}
              onChange={updateField('purchase_date')}
            />
            <Input
              id="appliance-warranty-end"
              label="Warranty ends"
              optional
              type="date"
              min={form.purchase_date || undefined}
              value={form.warranty_end_date}
              onChange={updateField('warranty_end_date')}
            />
            <Input
              id="appliance-amc-start"
              label="AMC starts"
              optional
              type="date"
              value={form.amc_start_date}
              onChange={updateField('amc_start_date')}
            />
            <Input
              id="appliance-amc-end"
              label="AMC ends"
              optional
              type="date"
              min={form.amc_start_date || undefined}
              value={form.amc_end_date}
              onChange={updateField('amc_end_date')}
            />
          </div>
          <Textarea
            id="appliance-notes"
            label="Notes"
            optional
            placeholder="e.g. Warranty card is in the kitchen drawer"
            maxLength={NOTES_MAX_LENGTH}
            value={form.notes}
            onChange={updateField('notes')}
          />
        </fieldset>

        <Alert>{formError || saveAppliance.error?.message}</Alert>

        <FormActions
          onCancel={onClose}
          submitLabel={appliance ? 'Save changes' : 'Add appliance'}
          loading={saveAppliance.isPending}
        />
      </form>
    </Modal>
  );
}
