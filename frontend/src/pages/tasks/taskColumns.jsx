import Badge from '../../components/ui/Badge';
import RecordCell from '../../components/ui/RecordCell';
import { PRIORITY_BADGE_VARIANT } from '../../constants/priority';
import { TASK_ACTION, TASK_STATUS_BADGE_VARIANT } from '../../constants/tasks';
import TaskAssignee from './TaskAssignee';
import TaskDueDate from './TaskDueDate';
import TaskIcon from './TaskIcon';
import TaskLink from './TaskLink';
import TaskRowActions from './TaskRowActions';
import TaskStatusSelect from './TaskStatusSelect';

/** `context`: { onAction(action, task), onStatusChange(task, status) }. */
export const TASK_COLUMNS = [
  {
    key: 'task',
    header: 'Task',
    render: (task, context) => (
      <RecordCell media={<TaskIcon task={task} />}>
        <button
          type="button"
          className="cell-title task-title-button"
          onClick={() => context.onAction(TASK_ACTION.view, task)}
        >
          {task.title}
        </button>
        {task.description && (
          <div className="cell-subtitle cell-subtitle--truncate" title={task.description}>
            {task.description}
          </div>
        )}
        <TaskLink record={task.linked_record} />
      </RecordCell>
    ),
  },
  { key: 'assignee', header: 'Assigned to', render: (task) => <TaskAssignee task={task} /> },
  { key: 'due', header: 'Due date', render: (task) => <TaskDueDate task={task} /> },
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
