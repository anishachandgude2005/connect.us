import { useState } from 'react';
import OwnerSelect from '../../components/OwnerSelect';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { PRIORITIES } from '../../constants/priority';
import { TASK_TITLE_MAX_LENGTH } from '../../constants/tasks';
import { NOTES_MAX_LENGTH } from '../../constants/ui';
import { useCreateTask, useUpdateTask } from '../../hooks/useTasks';
import { toTaskForm, toTaskPayload, validateTaskForm } from '../../utils/tasks';

/** Members can't reassign, so they are told who the task stays with instead of being offered a choice. */
function assigneeHint(task, userId) {
  if (task && task.assigned_to !== userId) {
    return `This task stays with ${task.assigned_name}. Only an admin can assign tasks to someone else.`;
  }
  return 'This task is assigned to you. Only an admin can assign tasks to someone else.';
}

/** Adds a task when `task` is null, otherwise edits it. Only admins choose the assignee. */
export default function TaskFormModal({ task, isAdmin, userId, onClose }) {
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const saveTask = task ? updateTask : createTask;
  const [form, setForm] = useState(() => toTaskForm(task));
  const [formError, setFormError] = useState('');

  function updateField(field) {
    return (event) => {
      setFormError('');
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };
  }

  function handleSubmit(event) {
    event.preventDefault();
    const error = validateTaskForm(form, isAdmin);
    setFormError(error);
    if (error) {
      saveTask.reset();
      return;
    }
    const details = toTaskPayload(form, isAdmin);
    saveTask.mutate(task ? { id: task.id, ...details } : details, { onSuccess: onClose });
  }

  return (
    <Modal title={task ? 'Edit task' : 'New task'} onClose={onClose} busy={saveTask.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="setup-fieldset" disabled={saveTask.isPending}>
          <div className="form-group">
            <label className="form-label" htmlFor="task-title">
              Task
            </label>
            <input
              id="task-title"
              type="text"
              className="form-input"
              placeholder="e.g. Pay the electricity bill"
              maxLength={TASK_TITLE_MAX_LENGTH}
              value={form.title}
              onChange={updateField('title')}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="task-description">
              Details <span className="muted-text">(optional)</span>
            </label>
            <textarea
              id="task-description"
              rows={3}
              className="form-textarea"
              maxLength={NOTES_MAX_LENGTH}
              value={form.description}
              onChange={updateField('description')}
            />
          </div>
          {isAdmin && (
            <div className="form-group">
              <label className="form-label" htmlFor="task-assignee">
                Assigned to
              </label>
              <OwnerSelect
                id="task-assignee"
                value={form.assigned_to}
                onChange={updateField('assigned_to')}
                emptyLabel="Choose a person"
              />
            </div>
          )}
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="task-priority">
                Priority
              </label>
              <select id="task-priority" className="form-select" value={form.priority} onChange={updateField('priority')}>
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="task-due-date">
                Due date <span className="muted-text">(optional)</span>
              </label>
              <input
                id="task-due-date"
                type="date"
                className="form-input"
                value={form.due_date}
                onChange={updateField('due_date')}
              />
            </div>
          </div>
          {!isAdmin && <p className="field-hint field-hint--section">{assigneeHint(task, userId)}</p>}
        </fieldset>

        <Alert>{formError || saveTask.error?.message}</Alert>

        <div className="modal-footer">
          <Button variant="secondary" onClick={onClose} disabled={saveTask.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={saveTask.isPending}>
            {task ? 'Save changes' : 'Add task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
