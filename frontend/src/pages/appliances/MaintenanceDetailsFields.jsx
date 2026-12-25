import { SERVICE_PROVIDER_MAX_LENGTH } from '../../constants/appliances';
import { NOTES_MAX_LENGTH, PHONE_MAX_LENGTH } from '../../constants/ui';

/** Provider, phone, cost and notes, shared by the add/edit form and the "mark done" form. */
export default function MaintenanceDetailsFields({ idPrefix, form, onFieldChange, costLabel }) {
  return (
    <>
      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label" htmlFor={`${idPrefix}-provider`}>
            Service provider <span className="muted-text">(optional)</span>
          </label>
          <input
            id={`${idPrefix}-provider`}
            type="text"
            className="form-input"
            placeholder="e.g. CoolCare Services"
            maxLength={SERVICE_PROVIDER_MAX_LENGTH}
            value={form.service_provider}
            onChange={onFieldChange('service_provider')}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor={`${idPrefix}-contact`}>
            Contact phone <span className="muted-text">(optional)</span>
          </label>
          <input
            id={`${idPrefix}-contact`}
            type="tel"
            className="form-input"
            placeholder="+91 98765 43210"
            maxLength={PHONE_MAX_LENGTH}
            value={form.contact_number}
            onChange={onFieldChange('contact_number')}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor={`${idPrefix}-cost`}>
            {costLabel} <span className="muted-text">(optional, ₹)</span>
          </label>
          <input
            id={`${idPrefix}-cost`}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            className="form-input"
            value={form.cost}
            onChange={onFieldChange('cost')}
          />
        </div>
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor={`${idPrefix}-notes`}>
          Notes <span className="muted-text">(optional)</span>
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          rows={2}
          className="form-textarea"
          placeholder="e.g. Gas refilled, filter replaced"
          maxLength={NOTES_MAX_LENGTH}
          value={form.notes}
          onChange={onFieldChange('notes')}
        />
      </div>
    </>
  );
}
