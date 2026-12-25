import { DOCUMENT_CATEGORY_DEFAULT } from '../constants/documents';

/** Form fields hold strings, so empty API values become ''; a new document starts blank. */
export function toDocumentForm(document) {
  return {
    title: document?.title ?? '',
    category: document?.category ?? DOCUMENT_CATEGORY_DEFAULT,
    owner_id: document?.owner_id ? String(document.owner_id) : '',
    issue_date: document?.issue_date ?? '',
    expiry_date: document?.expiry_date ?? '',
    cloud_link: document?.cloud_link ?? '',
    notes: document?.notes ?? '',
  };
}

export function toDocumentPayload(form) {
  return {
    title: form.title.trim(),
    category: form.category,
    owner_id: form.owner_id ? Number(form.owner_id) : null,
    issue_date: form.issue_date || null,
    expiry_date: form.expiry_date || null,
    cloud_link: form.cloud_link.trim(),
    notes: form.notes.trim(),
  };
}

/** The API's checks that need no lookup, shown before a round trip; '' when the form is valid. */
export function validateDocumentForm(form) {
  if (!form.title.trim()) return 'Enter a document title.';
  if (form.issue_date && form.expiry_date && form.expiry_date <= form.issue_date) {
    return 'The expiry date must be after the issue date.';
  }
  return '';
}
