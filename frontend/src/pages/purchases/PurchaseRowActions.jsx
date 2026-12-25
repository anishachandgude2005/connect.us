import { PURCHASE_ACTION, PURCHASE_STATUS } from '../../constants/purchases';

// Admins move a request along its workflow; the API's can_manage decides who may edit or delete it.
const ADMIN_ACTIONS_BY_STATUS = {
  [PURCHASE_STATUS.pending]: [PURCHASE_ACTION.review],
  [PURCHASE_STATUS.approved]: [PURCHASE_ACTION.markBought],
  [PURCHASE_STATUS.bought]: [],
  [PURCHASE_STATUS.rejected]: [],
};
const MANAGE_ACTIONS = [PURCHASE_ACTION.edit, PURCHASE_ACTION.delete];

const ACTION_BUTTON = {
  [PURCHASE_ACTION.review]: { label: 'Review', className: 'btn-purple-soft' },
  [PURCHASE_ACTION.markBought]: { label: 'Mark bought', className: 'btn-success-soft' },
  [PURCHASE_ACTION.edit]: { label: 'Edit', className: 'btn-secondary' },
  [PURCHASE_ACTION.delete]: { label: 'Delete', className: 'btn-danger-soft' },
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
      {actions.map((action) => (
        <button
          key={action}
          type="button"
          className={ACTION_BUTTON[action].className}
          onClick={() => context.onAction(action, purchase)}
          aria-label={`${ACTION_BUTTON[action].label} ${purchase.item_name}`}
        >
          {ACTION_BUTTON[action].label}
        </button>
      ))}
    </span>
  );
}
