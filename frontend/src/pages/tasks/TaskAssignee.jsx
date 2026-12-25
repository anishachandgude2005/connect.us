import Avatar from '../../components/ui/Avatar';
import { addedByText } from '../../utils/tasks';

/** Who has the task, with who added it underneath. */
export default function TaskAssignee({ task }) {
  return (
    <div className="member-cell">
      <Avatar name={task.assigned_name} size="small" />
      <div>
        <div className="member-cell-name">{task.assigned_name}</div>
        <div className="cell-subtitle">{addedByText(task)}</div>
      </div>
    </div>
  );
}
