import { useState } from 'react';
import Alert from '../../components/ui/Alert';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import { PRIORITIES } from '../../constants/priority';
import { ITEM_NAME_MAX_LENGTH } from '../../constants/purchases';
import { NOTES_MAX_LENGTH, URL_MAX_LENGTH } from '../../constants/ui';
import { useFormFields } from '../../hooks/useFormFields';
import { useCreatePurchase, useUpdatePurchase } from '../../hooks/usePurchases';
import { toPurchaseForm, toPurchasePayload, validatePurchaseForm } from '../../utils/purchases';

/** Adds a request when `purchase` is null, otherwise edits it. `isAdmin` decides the hint shown. */
export default function PurchaseFormModal({ purchase, isAdmin, onClose }) {
  const createPurchase = useCreatePurchase();
  const updatePurchase = useUpdatePurchase();
  const savePurchase = purchase ? updatePurchase : createPurchase;
  const [formError, setFormError] = useState('');
  const { form, updateField } = useFormFields(() => toPurchaseForm(purchase), () => setFormError(''));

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
          <Input
            id="purchase-item-name"
            label="Item"
            type="text"
            placeholder="e.g. Air purifier filter"
            maxLength={ITEM_NAME_MAX_LENGTH}
            value={form.item_name}
            onChange={updateField('item_name')}
          />
          <Input
            id="purchase-product-url"
            label="Product link"
            optional
            type="url"
            placeholder="https://…"
            maxLength={URL_MAX_LENGTH}
            value={form.product_url}
            onChange={updateField('product_url')}
          />
          <div className="form-grid-2">
            <Input
              id="purchase-price"
              label={
                <>
                  Estimated price <span className="muted-text">(optional, ₹)</span>
                </>
              }
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={form.estimated_price}
              onChange={updateField('estimated_price')}
            />
            <Select
              id="purchase-priority"
              label="Priority"
              options={PRIORITIES}
              value={form.priority}
              onChange={updateField('priority')}
            />
          </div>
          <Textarea
            id="purchase-notes"
            label="Notes"
            optional
            placeholder="Preferred brand or size, or why it's needed"
            maxLength={NOTES_MAX_LENGTH}
            value={form.notes}
            onChange={updateField('notes')}
          />
          {!isAdmin && (
            <p className="field-hint field-hint--section">
              You can change or delete your request until an admin reviews it.
            </p>
          )}
        </fieldset>

        <Alert>{formError || savePurchase.error?.message}</Alert>

        <FormActions
          onCancel={onClose}
          submitLabel={purchase ? 'Save changes' : 'Send request'}
          loading={savePurchase.isPending}
        />
      </form>
    </Modal>
  );
}
