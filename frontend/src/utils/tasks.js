import { PRIORITY_DEFAULT } from '../constants/priority';
import { TASK_STATUS } from '../constants/tasks';
import { toFormText } from './format';

/** Form fields hold strings, so empty API values become ''; a new task starts blank. */
export function toTaskForm(task) {
  return {
    title: toFormText(task?.title),
    description: toFormText(task?.description),
    assigned_to: toFormText(task?.assigned_to),
    priority: task?.priority ?? PRIORITY_DEFAULT,
    due_date: toFormText(task?.due_date),
  };
}

/** Members never send an assignee: the API keeps their tasks with whoever has them. */
export function toTaskPayload(form, canAssign) {
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    ...(canAssign && { assigned_to: Number(form.assigned_to) }),
    priority: form.priority,
    due_date: form.due_date || null,
  };
}

/** The API's checks that need no lookup, shown before a round trip; '' when the form is valid. */
export function validateTaskForm(form, canAssign) {
  if (!form.title.trim()) return 'Enter what needs doing.';
  if (canAssign && !form.assigned_to) return 'Choose who the task is for.';
  return '';
}

/** The task as it will look once the API accepts the new status, for an optimistic update. */
export function withTaskStatus(task, status) {
  const isOpen = status !== TASK_STATUS.completed;
  return {
    ...task,
    status,
    is_overdue: isOpen && task.days_until_due !== null && task.days_until_due < 0,
    completed_at: isOpen ? null : task.completed_at ?? new Date().toISOString(),
  };
}
