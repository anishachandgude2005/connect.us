import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { MAINTENANCE_ACTION } from '../../constants/appliances';
import { useCancelMaintenanceRecord, useDeleteMaintenanceRecord } from '../../hooks/useAppliances';
import { formatDate } from '../../utils/date';

const COPY = {
  [MAINTENANCE_ACTION.cancel]: {
    title: 'Cancel maintenance',
    confirmLabel: 'Cancel visit',
    cancelLabel: 'Keep it',
    message: (record) =>
      `Cancel the ${record.maintenance_type.toLowerCase()} planned for ${formatDate(record.maintenance_date)}? ` +
      'Its task is removed from Tasks. The record stays in the history as cancelled.',
  },
  [MAINTENANCE_ACTION.delete]: {
    title: 'Delete maintenance record',
    confirmLabel: 'Delete record',
    cancelLabel: 'Cancel',
    message: (record) =>
      `Delete the ${record.maintenance_type.toLowerCase()} record from ${formatDate(record.maintenance_date)}? ` +
      'This cannot be undone.',
  },
};

/** `action`: cancel or delete. `onDone(action)` runs after the change is saved. */
export default function MaintenanceConfirmDialog({ action, record, onClose, onDone }) {
  const cancelRecord = useCancelMaintenanceRecord();
  const deleteRecord = useDeleteMaintenanceRecord();
  const mutation = action === MAINTENANCE_ACTION.cancel ? cancelRecord : deleteRecord;
  const copy = COPY[action];

  return (
    <ConfirmDialog
      title={copy.title}
      message={copy.message(record)}
      confirmLabel={copy.confirmLabel}
      cancelLabel={copy.cancelLabel}
      onConfirm={() => mutation.mutate(record.id, { onSuccess: () => onDone(action) })}
      onCancel={onClose}
      loading={mutation.isPending}
      error={mutation.error?.message}
    />
  );
}
