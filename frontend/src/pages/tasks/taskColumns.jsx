import Badge from '../../components/ui/Badge';
import { PRIORITY_BADGE_VARIANT } from '../../constants/priority';
import { TASK_STATUS_BADGE_VARIANT } from '../../constants/tasks';
import { formatDate, formatRelativeDays, formatTimestamp } from '../../utils/date';
import TaskLink from './TaskLink';
import TaskRowActions from './TaskRowActions';
import TaskStatusSelect from './TaskStatusSelect';

function addedByText(task) {
  if (task.is_auto_generated) return 'Added automatically';
  return task.created_by_name ? `Added by ${task.created_by_name}` : '';
}

function renderDue(task) {
  const dueDate = task.due_date ? (
    <div>{formatDate(task.due_date)}</div>
  ) : (
    <span className="muted-text">No due date</span>
  );
  if (task.completed_at) {
    return (
      <>
        {dueDate}
        <div className="cell-subtitle">
          Done {formatTimestamp(task.completed_at)}
          {task.completed_by_name && ` by ${task.completed_by_name}`}
        </div>
      </>
    );
  }
  if (!task.due_date) return dueDate;
  const relativeDays = formatRelativeDays(task.days_until_due);
  return (
    <>
      {dueDate}
      <div className={`cell-subtitle ${task.is_overdue ? 'cell-subtitle--danger' : ''}`.trim()}>
        {task.is_overdue ? `Overdue · ${relativeDays}` : relativeDays}
      </div>
    </>
  );
}

/** `context`: { onAction(action, task), onStatusChange(task, status) }. */
export const TASK_COLUMNS = [
  {
    key: 'task',
    header: 'Task',
    render: (task) => (
      <>
        <div className="cell-title">{task.title}</div>
        {task.description && (
          <div className="cell-subtitle cell-subtitle--truncate" title={task.description}>
            {task.description}
          </div>
        )}
        <TaskLink record={task.linked_record} />
      </>
    ),
  },
  {
    key: 'assignee',
    header: 'Assigned to',
    render: (task) => (
      <>
        <div>{task.assigned_name}</div>
        <div className="cell-subtitle">{addedByText(task)}</div>
      </>
    ),
  },
  { key: 'due', header: 'Due', render: renderDue },
  {
    key: 'priority',
    header: 'Priority',
    render: (task) => <Badge variant={PRIORITY_BADGE_VARIANT[task.priority]}>{task.priority}</Badge>,
  },
  {
    key: 'status',
    header: 'Status',
    render: (task, context) =>
      task.can_change_status ? (
        <TaskStatusSelect task={task} onChange={context.onStatusChange} />
      ) : (
        <Badge variant={TASK_STATUS_BADGE_VARIANT[task.status]}>{task.status}</Badge>
      ),
  },
  {
    key: 'actions',
    header: <span className="visually-hidden">Actions</span>,
    className: 'cell-actions',
    render: (task, context) => <TaskRowActions task={task} context={context} />,
  },
];
