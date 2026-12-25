import { useState } from 'react';
import OwnerSelect from '../../components/OwnerSelect';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { DOCUMENT_CATEGORIES, DOCUMENT_NOTES_MAX_LENGTH, DOCUMENT_TITLE_MAX_LENGTH } from '../../constants/documents';
import { EXPIRY_WARNING_DAYS } from '../../constants/expiry';
import { URL_MAX_LENGTH } from '../../constants/ui';
import { useCreateDocument, useUpdateDocument } from '../../hooks/useDocuments';
import { todayInputValue } from '../../utils/date';
import { toDocumentForm, toDocumentPayload, validateDocumentForm } from '../../utils/documents';

/** Adds a document when `document` is null, otherwise edits it. */
export default function DocumentFormModal({ document, onClose }) {
  const createDocument = useCreateDocument();
  const updateDocument = useUpdateDocument();
  const saveDocument = document ? updateDocument : createDocument;
  const [form, setForm] = useState(() => toDocumentForm(document));
  const [formError, setFormError] = useState('');

  function updateField(field) {
    return (event) => {
      setFormError('');
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };
  }

  function handleSubmit(event) {
    event.preventDefault();
    const error = validateDocumentForm(form);
    setFormError(error);
    if (error) {
      saveDocument.reset();
      return;
    }
    const details = toDocumentPayload(form);
    saveDocument.mutate(document ? { id: document.id, ...details } : details, { onSuccess: onClose });
  }

  return (
    <Modal title={document ? 'Edit document' : 'Add document'} onClose={onClose} busy={saveDocument.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="setup-fieldset" disabled={saveDocument.isPending}>
          <div className="form-group">
            <label className="form-label" htmlFor="document-title">
              Title
            </label>
            <input
              id="document-title"
              type="text"
              className="form-input"
              placeholder="e.g. Ravi's passport"
              maxLength={DOCUMENT_TITLE_MAX_LENGTH}
              value={form.title}
              onChange={updateField('title')}
            />
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="document-category">
                Category
              </label>
              <select
                id="document-category"
                className="form-select"
                value={form.category}
                onChange={updateField('category')}
              >
                {DOCUMENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="document-owner">
                Belongs to <span className="muted-text">(optional)</span>
              </label>
              <OwnerSelect
                id="document-owner"
                value={form.owner_id}
                onChange={updateField('owner_id')}
                emptyLabel="The whole family"
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="document-issue-date">
                Issue date <span className="muted-text">(optional)</span>
              </label>
              <input
                id="document-issue-date"
                type="date"
                className="form-input"
                max={todayInputValue()}
                value={form.issue_date}
                onChange={updateField('issue_date')}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="document-expiry-date">
                Expiry date <span className="muted-text">(optional)</span>
              </label>
              <input
                id="document-expiry-date"
                type="date"
                className="form-input"
                min={form.issue_date || undefined}
                aria-describedby="document-expiry-hint"
                value={form.expiry_date}
                onChange={updateField('expiry_date')}
              />
            </div>
          </div>
          <p id="document-expiry-hint" className="field-hint field-hint--section">
            Saving a document that expires within {EXPIRY_WARNING_DAYS} days adds a renewal task to Tasks.
          </p>
          <div className="form-group">
            <label className="form-label" htmlFor="document-cloud-link">
              Link to the file <span className="muted-text">(optional)</span>
            </label>
            <input
              id="document-cloud-link"
              type="url"
              className="form-input"
              placeholder="https://drive.google.com/…"
              maxLength={URL_MAX_LENGTH}
              value={form.cloud_link}
              onChange={updateField('cloud_link')}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="document-notes">
              Notes <span className="muted-text">(optional)</span>
            </label>
            <textarea
              id="document-notes"
              rows={3}
              className="form-textarea"
              placeholder="e.g. Original is in the locker at home"
              maxLength={DOCUMENT_NOTES_MAX_LENGTH}
              value={form.notes}
              onChange={updateField('notes')}
            />
          </div>
        </fieldset>

        <Alert>{formError || saveDocument.error?.message}</Alert>

        <div className="modal-footer">
          <Button variant="secondary" onClick={onClose} disabled={saveDocument.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={saveDocument.isPending}>
            {document ? 'Save changes' : 'Add document'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
