import { useState } from 'react';
import OwnerSelect from '../../components/OwnerSelect';
import Alert from '../../components/ui/Alert';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import RequiredMark from '../../components/ui/RequiredMark';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import { PRIORITIES } from '../../constants/priority';
import { TASK_TITLE_MAX_LENGTH } from '../../constants/tasks';
import { NOTES_MAX_LENGTH } from '../../constants/ui';
import { useFormFields } from '../../hooks/useFormFields';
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
  const [formError, setFormError] = useState('');
  const { form, updateField } = useFormFields(() => toTaskForm(task), () => setFormError(''));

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
          <p className="form-required-note">
            Fields marked <RequiredMark /> are required.
          </p>
          <Input
            id="task-title"
            label="Task"
            required
            type="text"
            placeholder="e.g. Pay the electricity bill"
            maxLength={TASK_TITLE_MAX_LENGTH}
            value={form.title}
            onChange={updateField('title')}
          />
          <Textarea
            id="task-description"
            label="Details"
            optional
            placeholder="Anything that helps get it done"
            maxLength={NOTES_MAX_LENGTH}
            value={form.description}
            onChange={updateField('description')}
          />
          {isAdmin && (
            <OwnerSelect
              id="task-assignee"
              assignableOnly
              label="Assigned to"
              required
              value={form.assigned_to}
              onChange={updateField('assigned_to')}
              emptyLabel="Choose a person"
            />
          )}
          <div className="form-grid-2">
            <Select
              id="task-priority"
              label="Priority"
              options={PRIORITIES}
              value={form.priority}
              onChange={updateField('priority')}
            />
            <Input
              id="task-due-date"
              label="Due date"
              optional
              type="date"
              value={form.due_date}
              onChange={updateField('due_date')}
            />
          </div>
          {!isAdmin && <p className="field-hint field-hint--section">{assigneeHint(task, userId)}</p>}
        </fieldset>

        <Alert>{formError || saveTask.error?.message}</Alert>

        <FormActions
          onCancel={onClose}
          submitLabel={task ? 'Save changes' : 'Add task'}
          loading={saveTask.isPending}
        />
      </form>
    </Modal>
  );
}
