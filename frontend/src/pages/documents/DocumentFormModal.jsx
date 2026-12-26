import { useState } from 'react';
import OwnerSelect from '../../components/OwnerSelect';
import Alert from '../../components/ui/Alert';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import { DOCUMENT_CATEGORIES, DOCUMENT_NOTES_MAX_LENGTH, DOCUMENT_TITLE_MAX_LENGTH } from '../../constants/documents';
import { EXPIRY_WARNING_DAYS } from '../../constants/expiry';
import { URL_MAX_LENGTH } from '../../constants/ui';
import { useFormFields } from '../../hooks/useFormFields';
import { useCreateDocument, useUpdateDocument } from '../../hooks/useDocuments';
import { todayInputValue } from '../../utils/date';
import { toDocumentForm, toDocumentPayload, validateDocumentForm } from '../../utils/documents';

/** Adds a document when `document` is null, otherwise edits it. */
export default function DocumentFormModal({ document, onClose }) {
  const createDocument = useCreateDocument();
  const updateDocument = useUpdateDocument();
  const saveDocument = document ? updateDocument : createDocument;
  const [formError, setFormError] = useState('');
  const { form, updateField } = useFormFields(() => toDocumentForm(document), () => setFormError(''));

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
          <Input
            id="document-title"
            label="Title"
            type="text"
            placeholder="e.g. Ravi's passport"
            maxLength={DOCUMENT_TITLE_MAX_LENGTH}
            value={form.title}
            onChange={updateField('title')}
          />
          <div className="form-grid-2">
            <Select
              id="document-category"
              label="Category"
              options={DOCUMENT_CATEGORIES}
              value={form.category}
              onChange={updateField('category')}
            />
            <OwnerSelect
              id="document-owner"
              assignableOnly
              label="Belongs to"
              optional
              value={form.owner_id}
              onChange={updateField('owner_id')}
              emptyLabel="The whole family"
            />
            <Input
              id="document-issue-date"
              label="Issue date"
              optional
              type="date"
              max={todayInputValue()}
              value={form.issue_date}
              onChange={updateField('issue_date')}
            />
            <Input
              id="document-expiry-date"
              label="Expiry date"
              optional
              type="date"
              min={form.issue_date || undefined}
              aria-describedby="document-expiry-hint"
              value={form.expiry_date}
              onChange={updateField('expiry_date')}
            />
          </div>
          <p id="document-expiry-hint" className="field-hint field-hint--section">
            Saving a document that expires within {EXPIRY_WARNING_DAYS} days adds a renewal task to Tasks.
          </p>
          <Input
            id="document-cloud-link"
            label="Link to the file"
            optional
            type="url"
            placeholder="https://drive.google.com/…"
            maxLength={URL_MAX_LENGTH}
            value={form.cloud_link}
            onChange={updateField('cloud_link')}
          />
          <Textarea
            id="document-notes"
            label="Notes"
            optional
            placeholder="e.g. Original is in the locker at home"
            maxLength={DOCUMENT_NOTES_MAX_LENGTH}
            value={form.notes}
            onChange={updateField('notes')}
          />
        </fieldset>

        <Alert>{formError || saveDocument.error?.message}</Alert>

        <FormActions
          onCancel={onClose}
          submitLabel={document ? 'Save changes' : 'Add document'}
          loading={saveDocument.isPending}
        />
      </form>
    </Modal>
  );
}
