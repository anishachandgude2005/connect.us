import Input from '../../components/ui/Input';
import Textarea from '../../components/ui/Textarea';
import { SERVICE_PROVIDER_MAX_LENGTH } from '../../constants/appliances';
import { NOTES_MAX_LENGTH, PHONE_MAX_LENGTH } from '../../constants/ui';

/** Provider, phone, cost and notes, shared by the add/edit form and the "mark done" form. */
export default function MaintenanceDetailsFields({ idPrefix, form, onFieldChange, costLabel }) {
  return (
    <>
      <div className="form-grid-2">
        <Input
          id={`${idPrefix}-provider`}
          label="Service provider"
          optional
          type="text"
          placeholder="e.g. CoolCare Services"
          maxLength={SERVICE_PROVIDER_MAX_LENGTH}
          value={form.service_provider}
          onChange={onFieldChange('service_provider')}
        />
        <Input
          id={`${idPrefix}-contact`}
          label="Contact phone"
          optional
          type="tel"
          placeholder="+91 98765 43210"
          maxLength={PHONE_MAX_LENGTH}
          value={form.contact_number}
          onChange={onFieldChange('contact_number')}
        />
        <Input
          id={`${idPrefix}-cost`}
          label={
            <>
              {costLabel} <span className="muted-text">(optional, ₹)</span>
            </>
          }
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={form.cost}
          onChange={onFieldChange('cost')}
        />
      </div>
      <Textarea
        id={`${idPrefix}-notes`}
        label="Notes"
        optional
        rows={2}
        placeholder="e.g. Gas refilled, filter replaced"
        maxLength={NOTES_MAX_LENGTH}
        value={form.notes}
        onChange={onFieldChange('notes')}
      />
    </>
  );
}
