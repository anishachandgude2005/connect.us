import { PencilIcon, TrashIcon } from '../../components/Icons';
import Button from '../../components/ui/Button';
import IconButton from '../../components/ui/IconButton';
import { MAINTENANCE_ACTION, MAINTENANCE_STATUS } from '../../constants/appliances';
import { formatDate } from '../../utils/date';

// Keyed by display_status: only scheduled visits (upcoming or overdue) can be completed or cancelled.
const ACTIONS_BY_STATUS = {
  [MAINTENANCE_STATUS.scheduled]: [MAINTENANCE_ACTION.complete, MAINTENANCE_ACTION.cancel, MAINTENANCE_ACTION.edit, MAINTENANCE_ACTION.delete],
  [MAINTENANCE_STATUS.overdue]: [MAINTENANCE_ACTION.complete, MAINTENANCE_ACTION.cancel, MAINTENANCE_ACTION.edit, MAINTENANCE_ACTION.delete],
  [MAINTENANCE_STATUS.completed]: [MAINTENANCE_ACTION.edit, MAINTENANCE_ACTION.delete],
  [MAINTENANCE_STATUS.cancelled]: [MAINTENANCE_ACTION.delete],
};

// The visit's next steps keep their words; editing and deleting are the usual icons.
const ACTION_BUTTON = {
  [MAINTENANCE_ACTION.complete]: { label: 'Mark done', buttonProps: { variant: 'soft', color: 'success' } },
  [MAINTENANCE_ACTION.cancel]: { label: 'Cancel', buttonProps: { variant: 'outlined', color: 'neutral' } },
  [MAINTENANCE_ACTION.edit]: { label: 'Edit', icon: PencilIcon },
  [MAINTENANCE_ACTION.delete]: { label: 'Delete', icon: TrashIcon, color: 'danger' },
};

/** `context`: { isAdmin, onAction(action, record) }; members only read the history. */
export default function MaintenanceRowActions({ record, context }) {
  if (!context.isAdmin) return null;
  const visit = `${record.maintenance_type} on ${formatDate(record.maintenance_date)}`;

  return (
    <span className="table-actions">
      {ACTIONS_BY_STATUS[record.display_status].map((action) => {
        const { label, buttonProps, icon, color } = ACTION_BUTTON[action];
        const onClick = () => context.onAction(action, record);
        return icon ? (
          <IconButton key={action} icon={icon} label={`${label} ${visit}`} color={color} onClick={onClick} />
        ) : (
          <Button key={action} size="small" {...buttonProps} onClick={onClick}>
            {label}
          </Button>
        );
      })}
    </span>
  );
}
