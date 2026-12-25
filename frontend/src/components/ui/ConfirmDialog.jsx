import Alert from './Alert';
import Button from './Button';
import Modal from './Modal';

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  // Override when the action itself is a cancellation, so the two buttons don't both say "Cancel".
  cancelLabel = 'Cancel',
  // A Button variant; confirmations that destroy nothing use 'dark'.
  confirmVariant = 'danger',
  onConfirm,
  onCancel,
  loading = false,
  error = '',
}) {
  return (
    <Modal title={title} onClose={onCancel} busy={loading}>
      <p className="confirm-message">{message}</p>
      <Alert>{error}</Alert>
      <div className="modal-footer">
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={confirmVariant} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
