import { CheckSquareIcon, FileTextIcon, WrenchIcon } from '../../components/Icons';
import IconTile from '../../components/ui/IconTile';
import { TASK_LINK_TYPE, TASK_STATUS } from '../../constants/tasks';

// Automatic tasks show what added them; tasks people add show a checkbox.
const ICON_BY_LINK_TYPE = {
  [TASK_LINK_TYPE.document]: FileTextIcon,
  [TASK_LINK_TYPE.maintenance]: WrenchIcon,
};

function iconTone(task) {
  if (task.status === TASK_STATUS.completed) return 'success';
  return task.is_overdue ? 'danger' : 'purple';
}

/** The task's tile, coloured by where it stands: done, overdue or still open. */
export default function TaskIcon({ task, className, size }) {
  return (
    <IconTile
      icon={ICON_BY_LINK_TYPE[task.linked_record?.type] ?? CheckSquareIcon}
      tone={iconTone(task)}
      size={size}
      className={className}
    />
  );
}
