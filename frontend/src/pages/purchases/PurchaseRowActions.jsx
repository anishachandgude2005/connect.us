import { PencilIcon, TrashIcon } from '../../components/Icons';
import Button from '../../components/ui/Button';
import IconButton from '../../components/ui/IconButton';
import { PURCHASE_ACTION, PURCHASE_STATUS } from '../../constants/purchases';

// Admins move a request along its workflow; the API's can_manage decides who may edit or delete it.
const ADMIN_ACTIONS_BY_STATUS = {
  [PURCHASE_STATUS.pending]: [PURCHASE_ACTION.review],
  [PURCHASE_STATUS.approved]: [PURCHASE_ACTION.markBought],
  [PURCHASE_STATUS.bought]: [],
  [PURCHASE_STATUS.rejected]: [],
};
const MANAGE_ACTIONS = [PURCHASE_ACTION.edit, PURCHASE_ACTION.delete];

// The workflow steps keep their words; editing and deleting are the usual icons.
const ACTION_BUTTON = {
  [PURCHASE_ACTION.review]: { label: 'Review', buttonProps: { variant: 'soft' } },
  [PURCHASE_ACTION.markBought]: { label: 'Mark bought', buttonProps: { variant: 'soft', color: 'success' } },
  [PURCHASE_ACTION.edit]: { label: 'Edit', icon: PencilIcon },
  [PURCHASE_ACTION.delete]: { label: 'Delete', icon: TrashIcon, color: 'danger' },
};

/** `context`: { isAdmin, onAction(action, purchase) }. */
export default function PurchaseRowActions({ purchase, context }) {
  const actions = [
    ...(context.isAdmin ? ADMIN_ACTIONS_BY_STATUS[purchase.status] : []),
    ...(purchase.can_manage ? MANAGE_ACTIONS : []),
  ];
  if (actions.length === 0) return null;

  return (
    <span className="table-actions">
      {actions.map((action) => {
        const { label, buttonProps, icon, color } = ACTION_BUTTON[action];
        const accessibleLabel = `${label} ${purchase.item_name}`;
        const onClick = () => context.onAction(action, purchase);
        return icon ? (
          <IconButton key={action} icon={icon} label={accessibleLabel} color={color} onClick={onClick} />
        ) : (
          <Button key={action} size="small" {...buttonProps} onClick={onClick} aria-label={accessibleLabel}>
            {label}
          </Button>
        );
      })}
    </span>
  );
}
