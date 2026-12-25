import { TASK_STATUS_BADGE_VARIANT, TASK_STATUSES } from '../../constants/tasks';

/** Changes a task's status in place; the page saves it and shows the new value at once. */
export default function TaskStatusSelect({ task, onChange }) {
  return (
    <select
      className={`status-select status-select--${TASK_STATUS_BADGE_VARIANT[task.status]}`}
      aria-label={`Status of ${task.title}`}
      value={task.status}
      onChange={(event) => onChange(task, event.target.value)}
    >
      {TASK_STATUSES.map((status) => (
        <option key={status} value={status}>
          {status}
        </option>
      ))}
    </select>
  );
}
