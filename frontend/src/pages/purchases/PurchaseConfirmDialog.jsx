import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { PURCHASE_ACTION, PURCHASE_STATUS } from '../../constants/purchases';
import { useChangePurchaseStatus, useDeletePurchase } from '../../hooks/usePurchases';

const COPY = {
  [PURCHASE_ACTION.markBought]: {
    title: 'Mark as bought',
    confirmLabel: 'Mark bought',
    confirmVariant: 'dark',
    message: (purchase) => `Mark "${purchase.item_name}" as bought? This closes the request.`,
  },
  [PURCHASE_ACTION.delete]: {
    title: 'Delete request',
    confirmLabel: 'Delete request',
    confirmVariant: 'danger',
    message: (purchase) => `Delete the request for "${purchase.item_name}"? This cannot be undone.`,
  },
};

/** `action`: markBought or delete. `onDone(action)` runs after the change is saved. */
export default function PurchaseConfirmDialog({ action, purchase, onClose, onDone }) {
  const changeStatus = useChangePurchaseStatus();
  const deletePurchase = useDeletePurchase();
  const isDelete = action === PURCHASE_ACTION.delete;
  const mutation = isDelete ? deletePurchase : changeStatus;
  const variables = isDelete ? purchase.id : { id: purchase.id, status: PURCHASE_STATUS.bought };
  const copy = COPY[action];

  return (
    <ConfirmDialog
      title={copy.title}
      message={copy.message(purchase)}
      confirmLabel={copy.confirmLabel}
      confirmVariant={copy.confirmVariant}
      onConfirm={() => mutation.mutate(variables, { onSuccess: () => onDone(action) })}
      onCancel={onClose}
      loading={mutation.isPending}
      error={mutation.error?.message}
    />
  );
}
