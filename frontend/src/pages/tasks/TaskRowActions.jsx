import { TASK_ACTION } from '../../constants/tasks';

const ACTION_BUTTON = {
  [TASK_ACTION.edit]: { label: 'Edit', className: 'btn-secondary', isAllowed: (task) => task.can_edit },
  [TASK_ACTION.delete]: { label: 'Delete', className: 'btn-danger-soft', isAllowed: (task) => task.can_delete },
};

/** `context`: { onAction(action, task) }. The API's can_edit and can_delete decide what is offered. */
export default function TaskRowActions({ task, context }) {
  const actions = Object.keys(ACTION_BUTTON).filter((action) => ACTION_BUTTON[action].isAllowed(task));
  if (actions.length === 0) return null;

  return (
    <span className="table-actions">
      {actions.map((action) => (
        <button
          key={action}
          type="button"
          className={ACTION_BUTTON[action].className}
          onClick={() => context.onAction(action, task)}
          aria-label={`${ACTION_BUTTON[action].label} ${task.title}`}
        >
          {ACTION_BUTTON[action].label}
        </button>
      ))}
    </span>
  );
}
