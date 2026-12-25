import { EyeIcon, PencilIcon, TrashIcon } from '../../components/Icons';
import IconButton from '../../components/ui/IconButton';
import { TASK_ACTION } from '../../constants/tasks';

const ACTION_BUTTON = {
  [TASK_ACTION.view]: { label: 'View', icon: EyeIcon, isAllowed: () => true },
  [TASK_ACTION.edit]: { label: 'Edit', icon: PencilIcon, isAllowed: (task) => task.can_edit },
  [TASK_ACTION.delete]: { label: 'Delete', icon: TrashIcon, color: 'danger', isAllowed: (task) => task.can_delete },
};

/** `context`: { onAction(action, task) }. Anyone can view; the API's can_edit and can_delete decide the rest. */
export default function TaskRowActions({ task, context }) {
  const actions = Object.keys(ACTION_BUTTON).filter((action) => ACTION_BUTTON[action].isAllowed(task));

  return (
    <span className="table-actions">
      {actions.map((action) => (
        <IconButton
          key={action}
          icon={ACTION_BUTTON[action].icon}
          label={`${ACTION_BUTTON[action].label} ${task.title}`}
          color={ACTION_BUTTON[action].color}
          onClick={() => context.onAction(action, task)}
        />
      ))}
    </span>
  );
}
