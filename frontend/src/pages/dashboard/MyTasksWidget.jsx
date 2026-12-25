import { Link } from 'react-router';
import { CheckIcon, CheckSquareIcon } from '../../components/Icons';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import { PRIORITY_BADGE_VARIANT } from '../../constants/priority';
import { ROUTES, listPath, taskPath } from '../../constants/routes';
import { TASK_FILTERS, TASK_STATUS, TASK_STATUS_OPEN } from '../../constants/tasks';
import { useChangeTaskStatus } from '../../hooks/useTasks';
import { classNames } from '../../utils/classNames';
import { formatDate, formatRelativeDays } from '../../utils/date';
import { isFamilyAdmin } from '../../utils/session';
import DashboardWidget from './DashboardWidget';

function dueText(task) {
  if (!task.due_date) return 'No due date';
  const relativeDays = formatRelativeDays(task.days_until_due);
  return task.is_overdue ? `Overdue · ${relativeDays}` : `Due ${formatDate(task.due_date)} · ${relativeDays}`;
}

// Members only see tasks that are theirs, so their link needs no assignee filter (and their page has no control to clear one).
function myTasksPath(user) {
  const filters = { [TASK_FILTERS.status]: TASK_STATUS_OPEN };
  return listPath(ROUTES.tasks, isFamilyAdmin(user) ? { ...filters, [TASK_FILTERS.assignedTo]: user.id } : filters);
}

export default function MyTasksWidget({ query, user }) {
  const changeStatus = useChangeTaskStatus();
  const myTasks = query.data?.my_tasks;
  const tasks = myTasks?.tasks ?? [];
  // The ticked task stays, struck through, until the refreshed dashboard drops it.
  const completingId = changeStatus.isPending ? changeStatus.variables.id : null;
  const hasMore = Boolean(myTasks && myTasks.total > tasks.length);

  return (
    <DashboardWidget
      title="My tasks"
      subtitle="Open tasks assigned to you, soonest first"
      icon={CheckSquareIcon}
      action={{ to: myTasksPath(user), label: 'View my tasks' }}
      query={query}
      isEmpty={tasks.length === 0}
      emptyState={{ title: 'Nothing on your list', description: 'Tasks assigned to you show up here.' }}
      footer={hasMore && `Showing ${tasks.length} of ${myTasks.total} open tasks.`}
    >
      <Alert>{changeStatus.isError && `Could not complete the task. ${changeStatus.error.message}`}</Alert>
      <ul className="card-list task-list">
        {tasks.map((task) => {
          const isCompleting = task.id === completingId;
          return (
            <li key={task.id} className={classNames('list-row', task.is_overdue && 'list-row--overdue')}>
              <span className="list-row-left">
                <label className="task-check">
                  <input
                    type="checkbox"
                    className="task-checkbox-native"
                    checked={isCompleting}
                    disabled={changeStatus.isPending}
                    onChange={() => changeStatus.mutate({ id: task.id, status: TASK_STATUS.completed })}
                    aria-label={`Mark "${task.title}" complete`}
                  />
                  <span className={classNames('task-checkbox', isCompleting && 'task-checkbox--checked')} aria-hidden="true">
                    {isCompleting && <CheckIcon size={11} />}
                  </span>
                </label>
                <span className="list-row-text">
                  <Link
                    to={taskPath(task.id)}
                    className={classNames('list-row-title list-row-link', isCompleting && 'list-row-title--done')}
                  >
                    {task.title}
                  </Link>
                  <span className={classNames('list-row-meta', task.is_overdue && 'list-row-meta--danger')}>
                    {dueText(task)}
                  </span>
                </span>
              </span>
              <Badge variant={PRIORITY_BADGE_VARIANT[task.priority]}>{task.priority}</Badge>
            </li>
          );
        })}
      </ul>
    </DashboardWidget>
  );
}
