import { MAINTENANCE_ACTION, MAINTENANCE_STATUS } from '../../constants/appliances';

// Keyed by display_status: only scheduled visits (upcoming or overdue) can be completed or cancelled.
const ACTIONS_BY_STATUS = {
  [MAINTENANCE_STATUS.scheduled]: [MAINTENANCE_ACTION.complete, MAINTENANCE_ACTION.edit, MAINTENANCE_ACTION.cancel, MAINTENANCE_ACTION.delete],
  [MAINTENANCE_STATUS.overdue]: [MAINTENANCE_ACTION.complete, MAINTENANCE_ACTION.edit, MAINTENANCE_ACTION.cancel, MAINTENANCE_ACTION.delete],
  [MAINTENANCE_STATUS.completed]: [MAINTENANCE_ACTION.edit, MAINTENANCE_ACTION.delete],
  [MAINTENANCE_STATUS.cancelled]: [MAINTENANCE_ACTION.delete],
};

const ACTION_BUTTON = {
  [MAINTENANCE_ACTION.complete]: { label: 'Mark done', className: 'btn-success-soft' },
  [MAINTENANCE_ACTION.edit]: { label: 'Edit', className: 'btn-secondary' },
  [MAINTENANCE_ACTION.cancel]: { label: 'Cancel', className: 'btn-secondary' },
  [MAINTENANCE_ACTION.delete]: { label: 'Delete', className: 'btn-danger-soft' },
};

/** `context`: { isAdmin, onAction(action, record) }; members only read the history. */
export default function MaintenanceRowActions({ record, context }) {
  if (!context.isAdmin) return null;

  return (
    <span className="table-actions">
      {ACTIONS_BY_STATUS[record.display_status].map((action) => (
        <button
          key={action}
          type="button"
          className={ACTION_BUTTON[action].className}
          onClick={() => context.onAction(action, record)}
        >
          {ACTION_BUTTON[action].label}
        </button>
      ))}
    </span>
  );
}
