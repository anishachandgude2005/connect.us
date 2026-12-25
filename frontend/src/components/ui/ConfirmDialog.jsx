import Alert from './Alert';
import FormActions from './FormActions';
import Modal from './Modal';

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  // Override when the action itself is a cancellation, so the two buttons don't both say "Cancel".
  cancelLabel = 'Cancel',
  // A Button color; confirmations that destroy nothing use 'primary'.
  confirmColor = 'danger',
  onConfirm,
  onCancel,
  loading = false,
  error = '',
}) {
  return (
    <Modal title={title} onClose={onCancel} busy={loading}>
      <p className="confirm-message">{message}</p>
      <Alert>{error}</Alert>
      <FormActions
        submitLabel={confirmLabel}
        submitColor={confirmColor}
        onSubmit={onConfirm}
        onCancel={onCancel}
        cancelLabel={cancelLabel}
        loading={loading}
      />
    </Modal>
  );
}
