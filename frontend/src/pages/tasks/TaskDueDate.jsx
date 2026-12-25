import { CalendarIcon } from '../../components/Icons';
import { classNames } from '../../utils/classNames';
import { formatDate, formatRelativeDays, formatTimestamp } from '../../utils/date';

/** The line under the date: when it was done, or how far off it is. null when there's nothing to add. */
function dueNote(task) {
  if (task.completed_at) {
    const doneBy = task.completed_by_name ? ` by ${task.completed_by_name}` : '';
    return `Done ${formatTimestamp(task.completed_at)}${doneBy}`;
  }
  if (!task.due_date) return null;
  const relativeDays = formatRelativeDays(task.days_until_due);
  return task.is_overdue ? `Overdue · ${relativeDays}` : relativeDays;
}

export default function TaskDueDate({ task }) {
  const note = dueNote(task);

  return (
    <div className={classNames('task-due', task.is_overdue && 'task-due--overdue')}>
      <CalendarIcon className="task-due-icon" size={15} />
      <div>
        {task.due_date ? (
          <div className="task-due-date">{formatDate(task.due_date)}</div>
        ) : (
          <div className="muted-text">No due date</div>
        )}
        {note && <div className={classNames('cell-subtitle', task.is_overdue && 'cell-subtitle--danger')}>{note}</div>}
      </div>
    </div>
  );
}
