import { PRIORITY_DEFAULT } from '../constants/priority';
import { toFormText } from './format';

/** Form fields hold strings, so empty API values become ''; a new request starts blank. */
export function toPurchaseForm(purchase) {
  return {
    item_name: toFormText(purchase?.item_name),
    product_url: toFormText(purchase?.product_url),
    estimated_price: toFormText(purchase?.estimated_price),
    priority: purchase?.priority ?? PRIORITY_DEFAULT,
    notes: toFormText(purchase?.notes),
  };
}

export function toPurchasePayload(form) {
  return {
    item_name: form.item_name.trim(),
    product_url: form.product_url.trim(),
    estimated_price: form.estimated_price === '' ? null : form.estimated_price,
    priority: form.priority,
    notes: form.notes.trim(),
  };
}

/** The API's checks that need no lookup, shown before a round trip; '' when the form is valid. */
export function validatePurchaseForm(form) {
  if (!form.item_name.trim()) return 'Enter the item you need.';
  if (form.estimated_price !== '' && Number(form.estimated_price) < 0) return 'The price cannot be negative.';
  return '';
}
