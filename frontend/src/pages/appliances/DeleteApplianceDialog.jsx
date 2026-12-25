import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useDeleteAppliance } from '../../hooks/useAppliances';
import { pluralize } from '../../utils/format';

/** Names how much history goes with the appliance, because the delete takes it too. */
export default function DeleteApplianceDialog({ appliance, onClose, onDeleted }) {
  const deleteAppliance = useDeleteAppliance();
  const history = appliance.maintenance_count
    ? ` Its ${pluralize(appliance.maintenance_count, 'maintenance record')} will be deleted too.`
    : '';

  function handleConfirm() {
    deleteAppliance.mutate(appliance.id, { onSuccess: onDeleted });
  }

  return (
    <ConfirmDialog
      title="Delete appliance"
      message={`Delete ${appliance.name}?${history} Completed tasks stay in Tasks.`}
      confirmLabel="Delete appliance"
      onConfirm={handleConfirm}
      onCancel={onClose}
      loading={deleteAppliance.isPending}
      error={deleteAppliance.error?.message}
    />
  );
}
