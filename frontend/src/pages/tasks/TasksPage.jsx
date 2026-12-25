import { useState } from 'react';
import '../../styles/Modules.css';
import OwnerSelect from '../../components/OwnerSelect';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DataTable from '../../components/ui/DataTable';
import ErrorState from '../../components/ui/ErrorState';
import FilterPills from '../../components/ui/FilterPills';
import ListEmptyState from '../../components/ui/ListEmptyState';
import Pagination from '../../components/ui/Pagination';
import SearchInput from '../../components/ui/SearchInput';
import SingleRecordNotice from '../../components/ui/SingleRecordNotice';
import StatCards from '../../components/ui/StatCards';
import { PRIORITIES } from '../../constants/priority';
import {
  TASK_ACTION,
  TASK_FILTERS,
  TASK_ORIGIN_OPTIONS,
  TASK_SORT_OPTIONS,
  TASK_STATUS,
  TASK_STATUS_FILTER_OPTIONS,
  TASK_STATUS_OVERDUE,
} from '../../constants/tasks';
import { DEFAULT_PAGE_SIZE } from '../../constants/ui';
import { useListParams } from '../../hooks/useListParams';
import { useSession } from '../../hooks/useSession';
import { useChangeTaskStatus, useDeleteTask, useTasks } from '../../hooks/useTasks';
import { isFamilyAdmin } from '../../utils/session';
import TaskFormModal from './TaskFormModal';
import { TASK_COLUMNS } from './taskColumns';

// The counts cover every task the viewer can see and ignore the table's search and filters. Each task
// counts once, so the cards add up: an open task past its due date is Overdue, not To do or In progress.
const SUMMARY_CARDS = [
  { key: TASK_STATUS.pending, label: 'To do' },
  { key: TASK_STATUS.inProgress, label: 'In progress' },
  { key: TASK_STATUS_OVERDUE, label: 'Overdue' },
  { key: TASK_STATUS.completed, label: 'Completed' },
];

const FORM_ACTIONS = [TASK_ACTION.add, TASK_ACTION.edit];

const EMPTY_MESSAGES = {
  empty: {
    title: 'No tasks yet',
    description: 'Add a chore or errand with a due date. Renewals and maintenance visits show up here on their own.',
  },
  noMatches: { title: 'No tasks match', description: 'Try a different search, or clear the filters.' },
};

const PRIORITY_FILTER_OPTIONS = [
  { value: '', label: 'Any priority' },
  ...PRIORITIES.map((priority) => ({ value: priority, label: priority })),
];

function SelectFilter({ label, options, value, onChange }) {
  return (
    <select
      className="form-select toolbar-select"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export default function TasksPage() {
  const { user } = useSession();
  const { page, search, filters, setPage, setSearch, setFilter } = useListParams(Object.values(TASK_FILTERS));
  const tasksQuery = useTasks({ page, search, filters });
  const changeStatus = useChangeTaskStatus();
  const deleteTask = useDeleteTask();
  // null: closed; { action, task }: the dialog for that action (task is null when adding).
  const [dialog, setDialog] = useState(null);

  const isAdmin = isFamilyAdmin(user);
  const tasks = tasksQuery.data?.tasks ?? [];
  // Sorting only reorders the list, so it doesn't count as narrowing it.
  const hasFilters = Boolean(
    search || Object.entries(filters).some(([name, value]) => name !== TASK_FILTERS.sort && value)
  );
  const tableContext = {
    onAction: (action, task) => setDialog({ action, task }),
    onStatusChange: (task, status) => changeStatus.mutate({ id: task.id, status, title: task.title }),
  };

  function closeDialog() {
    setDialog(null);
    deleteTask.reset();
  }

  function handleConfirmDelete() {
    deleteTask.mutate(dialog.task.id, {
      onSuccess: () => {
        closeDialog();
        // Deleting the only row of a later page would otherwise leave an empty page behind.
        if (tasks.length === 1 && page > 1) setPage(page - 1);
      },
    });
  }

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">TASKS</div>
          <h2 className="module-banner-title">Family tasks</h2>
          <p className="module-banner-sub">
            {isAdmin
              ? 'Hand out chores and errands, and see what everyone has on. Renewals and maintenance visits add their own tasks.'
              : 'Your chores and errands, and the ones you added. Renewals and maintenance visits add their own tasks.'}
          </p>
        </div>
        <div className="module-banner-actions">
          <Button onClick={() => setDialog({ action: TASK_ACTION.add, task: null })}>New task</Button>
        </div>
      </section>

      <StatCards cards={SUMMARY_CARDS} values={tasksQuery.data?.summary} isLoading={tasksQuery.isPending} />

      <section className="card table-panel">
        <div className="table-toolbar">
          <div>
            <h3 className="panel-title">{isAdmin ? 'All tasks' : 'Your tasks'}</h3>
            <p className="panel-subtitle">Open tasks first, soonest due first. Search by task or details.</p>
          </div>
          <SearchInput value={search} onSearch={setSearch} placeholder="Search tasks" label="Search tasks" />
        </div>
        <div className="table-toolbar table-toolbar--filters">
          <FilterPills
            label="Filter by status"
            options={TASK_STATUS_FILTER_OPTIONS}
            value={filters[TASK_FILTERS.status]}
            onChange={(status) => setFilter(TASK_FILTERS.status, status)}
          />
          <div className="table-toolbar">
            <SelectFilter
              label="Filter by priority"
              options={PRIORITY_FILTER_OPTIONS}
              value={filters[TASK_FILTERS.priority]}
              onChange={(priority) => setFilter(TASK_FILTERS.priority, priority)}
            />
            {isAdmin && (
              <OwnerSelect
                className="form-select toolbar-select"
                aria-label="Filter by assignee"
                value={filters[TASK_FILTERS.assignedTo]}
                onChange={(event) => setFilter(TASK_FILTERS.assignedTo, event.target.value)}
                emptyLabel="Anyone"
              />
            )}
            <SelectFilter
              label="Filter by source"
              options={TASK_ORIGIN_OPTIONS}
              value={filters[TASK_FILTERS.origin]}
              onChange={(origin) => setFilter(TASK_FILTERS.origin, origin)}
            />
            <SelectFilter
              label="Sort tasks"
              options={TASK_SORT_OPTIONS}
              value={filters[TASK_FILTERS.sort]}
              onChange={(sort) => setFilter(TASK_FILTERS.sort, sort)}
            />
          </div>
        </div>

        {filters[TASK_FILTERS.record] && (
          <SingleRecordNotice noun="task" onShowAll={() => setFilter(TASK_FILTERS.record, '')} />
        )}
        <Alert>
          {changeStatus.isError &&
            `Could not change the status of "${changeStatus.variables.title}". ${changeStatus.error.message}`}
        </Alert>

        {tasksQuery.isError ? (
          <ErrorState
            title="Could not load tasks"
            error={tasksQuery.error}
            onRetry={tasksQuery.refetch}
            retrying={tasksQuery.isFetching}
          />
        ) : (
          <>
            <DataTable
              caption="Family tasks"
              columns={TASK_COLUMNS}
              rows={tasks}
              context={tableContext}
              isLoading={tasksQuery.isPending}
              isRefreshing={tasksQuery.isPlaceholderData}
              skeletonRows={DEFAULT_PAGE_SIZE}
              emptyState={
                <ListEmptyState
                  page={page}
                  hasFilters={hasFilters}
                  onFirstPage={() => setPage(1)}
                  {...EMPTY_MESSAGES}
                />
              }
            />
            <Pagination
              pagination={tasksQuery.data?.pagination}
              onPageChange={setPage}
              disabled={tasksQuery.isPlaceholderData}
            />
          </>
        )}
      </section>

      {FORM_ACTIONS.includes(dialog?.action) && (
        <TaskFormModal task={dialog.task} isAdmin={isAdmin} userId={user?.id} onClose={closeDialog} />
      )}
      {dialog?.action === TASK_ACTION.delete && (
        <ConfirmDialog
          title="Delete task"
          message={
            dialog.task.is_auto_generated
              ? `Delete "${dialog.task.title}"? It comes back if its document or maintenance visit is saved again.`
              : `Delete "${dialog.task.title}"? This cannot be undone.`
          }
          confirmLabel="Delete task"
          onConfirm={handleConfirmDelete}
          onCancel={closeDialog}
          loading={deleteTask.isPending}
          error={deleteTask.error?.message}
        />
      )}
    </div>
  );
}
