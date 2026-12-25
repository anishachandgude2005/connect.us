import Alert from './Alert';
import Button from './Button';
import Modal from './Modal';

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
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
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
