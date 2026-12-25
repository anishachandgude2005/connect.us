import { PRIORITY_DEFAULT } from '../constants/priority';
import { TASK_FILTERS, TASK_LAYOUT_PARAMS, TASK_SORT_QUERY, TASK_STATUS } from '../constants/tasks';
import { toFormText } from './format';
import { readPageSize } from './pagination';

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

/** Who added the task, for the line under the assignee; '' when the API doesn't say. */
export function addedByText(task) {
  if (task.is_auto_generated) return 'Added automatically';
  return task.created_by_name ? `Added by ${task.created_by_name}` : '';
}

/** The list's URL params as the API reads them: the sort choice becomes sort and order, and an unknown page size the default. */
export function toTaskListQuery({ page, search, filters }) {
  const { [TASK_FILTERS.sort]: sort, [TASK_FILTERS.pageSize]: pageSize, ...apiFilters } = filters;
  return { page, page_size: readPageSize(pageSize), search, ...apiFilters, ...TASK_SORT_QUERY[sort] };
}

export function hasTaskFilters(search, filters) {
  return Boolean(search || Object.entries(filters).some(([name, value]) => value && !TASK_LAYOUT_PARAMS.includes(name)));
}
