import Button from './Button';

/**
 * The buttons at the foot of a form or dialog: cancel, any `children`, then the main action.
 * Without `onSubmit` the main button submits its form. While `loading`, cancel is disabled and the main button spins.
 * `submitDisabled` holds the main action back until the form allows it, such as a typed confirmation.
 */
export default function FormActions({
  submitLabel,
  submitColor = 'primary',
  onSubmit,
  onCancel,
  cancelLabel = 'Cancel',
  loading = false,
  submitDisabled = false,
  children,
}) {
  return (
    <div className="form-actions">
      {onCancel && (
        <Button variant="outlined" color="neutral" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
      )}
      {children}
      {submitLabel && (
        <Button
          type={onSubmit ? 'button' : 'submit'}
          color={submitColor}
          onClick={onSubmit}
          loading={loading}
          disabled={submitDisabled}
        >
          {submitLabel}
        </Button>
      )}
    </div>
  );
}
