import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { PRIORITIES } from '../../constants/priority';
import { ITEM_NAME_MAX_LENGTH } from '../../constants/purchases';
import { NOTES_MAX_LENGTH, URL_MAX_LENGTH } from '../../constants/ui';
import { useCreatePurchase, useUpdatePurchase } from '../../hooks/usePurchases';
import { toPurchaseForm, toPurchasePayload, validatePurchaseForm } from '../../utils/purchases';

/** Adds a request when `purchase` is null, otherwise edits it. `isAdmin` decides the hint shown. */
export default function PurchaseFormModal({ purchase, isAdmin, onClose }) {
  const createPurchase = useCreatePurchase();
  const updatePurchase = useUpdatePurchase();
  const savePurchase = purchase ? updatePurchase : createPurchase;
  const [form, setForm] = useState(() => toPurchaseForm(purchase));
  const [formError, setFormError] = useState('');

  function updateField(field) {
    return (event) => {
      setFormError('');
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };
  }

  function handleSubmit(event) {
    event.preventDefault();
    const error = validatePurchaseForm(form);
    setFormError(error);
    if (error) {
      savePurchase.reset();
      return;
    }
    const details = toPurchasePayload(form);
    savePurchase.mutate(purchase ? { id: purchase.id, ...details } : details, { onSuccess: onClose });
  }

  return (
    <Modal title={purchase ? 'Edit request' : 'New purchase request'} onClose={onClose} busy={savePurchase.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="setup-fieldset" disabled={savePurchase.isPending}>
          <div className="form-group">
            <label className="form-label" htmlFor="purchase-item-name">
              Item
            </label>
            <input
              id="purchase-item-name"
              type="text"
              className="form-input"
              placeholder="e.g. Air purifier filter"
              maxLength={ITEM_NAME_MAX_LENGTH}
              value={form.item_name}
              onChange={updateField('item_name')}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="purchase-product-url">
              Product link <span className="muted-text">(optional)</span>
            </label>
            <input
              id="purchase-product-url"
              type="url"
              className="form-input"
              placeholder="https://…"
              maxLength={URL_MAX_LENGTH}
              value={form.product_url}
              onChange={updateField('product_url')}
            />
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="purchase-price">
                Estimated price <span className="muted-text">(optional, ₹)</span>
              </label>
              <input
                id="purchase-price"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                className="form-input"
                value={form.estimated_price}
                onChange={updateField('estimated_price')}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="purchase-priority">
                Priority
              </label>
              <select
                id="purchase-priority"
                className="form-select"
                value={form.priority}
                onChange={updateField('priority')}
              >
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="purchase-notes">
              Notes <span className="muted-text">(optional)</span>
            </label>
            <textarea
              id="purchase-notes"
              rows={3}
              className="form-textarea"
              placeholder="Preferred brand or size, or why it's needed"
              maxLength={NOTES_MAX_LENGTH}
              value={form.notes}
              onChange={updateField('notes')}
            />
          </div>
          {!isAdmin && (
            <p className="field-hint field-hint--section">
              You can change or delete your request until an admin reviews it.
            </p>
          )}
        </fieldset>

        <Alert>{formError || savePurchase.error?.message}</Alert>

        <div className="modal-footer">
          <Button variant="secondary" onClick={onClose} disabled={savePurchase.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={savePurchase.isPending}>
            {purchase ? 'Save changes' : 'Send request'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
