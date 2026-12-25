import { PencilIcon, TrashIcon } from '../../components/Icons';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import FilterPills from '../../components/ui/FilterPills';
import Modal from '../../components/ui/Modal';
import { PRIORITY_BADGE_VARIANT } from '../../constants/priority';
import { TASK_ACTION, TASK_STATUS_BADGE_VARIANT, TASK_STATUSES } from '../../constants/tasks';
import { formatTimestamp, formatWeekdayDate } from '../../utils/date';
import TaskAssignee from './TaskAssignee';
import TaskDueDate from './TaskDueDate';
import TaskIcon from './TaskIcon';
import TaskLink from './TaskLink';

const STATUS_OPTIONS = TASK_STATUSES.map((status) => ({ value: status, label: status }));

/** The rows of the details list; empty values are left out. */
function detailFields(task) {
  return [
    { label: 'Details', value: task.description },
    { label: 'Assigned to', value: <TaskAssignee task={task} /> },
    { label: 'Due date', value: <TaskDueDate task={task} /> },
    { label: 'Linked to', value: task.linked_record && <TaskLink record={task.linked_record} /> },
    { label: 'Added on', value: formatTimestamp(task.created_at, '') },
    { label: 'Last updated', value: formatTimestamp(task.updated_at, '') },
  ].filter((field) => field.value);
}

/**
 * A task's details beside the list. Changing the status saves at once; editing and deleting hand over to
 * the page's form and confirmation. The API's can_* flags decide what is offered.
 */
export default function TaskDetailsDrawer({ task, statusError, onStatusChange, onAction, onClose }) {
  return (
    <Modal variant="drawer" title={task.title} onClose={onClose}>
      <div className="drawer-summary">
        <TaskIcon task={task} className="drawer-summary-icon" size={22} />
        <div className="drawer-summary-text">
          <span className="task-drawer-badges">
            <Badge variant={TASK_STATUS_BADGE_VARIANT[task.status]}>{task.status}</Badge>
            <Badge variant={PRIORITY_BADGE_VARIANT[task.priority]}>{task.priority} priority</Badge>
          </span>
          <span className="drawer-summary-date">
            {task.due_date ? `Due ${formatWeekdayDate(task.due_date)}` : 'No due date'}
          </span>
        </div>
      </div>

      {task.can_change_status && (
        <div className="task-drawer-status">
          <span className="task-drawer-label">Status</span>
          <FilterPills
            label={`Status of ${task.title}`}
            options={STATUS_OPTIONS}
            value={task.status}
            onChange={(status) => status !== task.status && onStatusChange(task, status)}
          />
        </div>
      )}
      <Alert>{statusError}</Alert>

      <dl className="drawer-fields">
        {detailFields(task).map((field) => (
          <div key={field.label} className="drawer-field">
            <dt>{field.label}</dt>
            <dd>{field.value}</dd>
          </div>
        ))}
      </dl>

      {(task.can_edit || task.can_delete) && (
        <div className="drawer-actions">
          {task.can_edit && (
            <Button variant="outlined" color="neutral" startIcon={PencilIcon} onClick={() => onAction(TASK_ACTION.edit, task)}>
              Edit task
            </Button>
          )}
          {task.can_delete && (
            <Button variant="soft" color="danger" startIcon={TrashIcon} onClick={() => onAction(TASK_ACTION.delete, task)}>
              Delete task
            </Button>
          )}
        </div>
      )}
    </Modal>
  );
}
