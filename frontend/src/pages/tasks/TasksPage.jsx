import { useState } from 'react';
import '../../styles/Modules.css';
import '../../styles/Tasks.css';
import { ListChecksIcon } from '../../components/Icons';
import Alert from '../../components/ui/Alert';
import Card from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DataTable from '../../components/ui/DataTable';
import ErrorState from '../../components/ui/ErrorState';
import ListEmptyState from '../../components/ui/ListEmptyState';
import Pagination from '../../components/ui/Pagination';
import PanelHeader from '../../components/ui/PanelHeader';
import SearchInput from '../../components/ui/SearchInput';
import SingleRecordNotice from '../../components/ui/SingleRecordNotice';
import { TASK_ACTION, TASK_FILTERS } from '../../constants/tasks';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../constants/ui';
import { useListParams } from '../../hooks/useListParams';
import { useSession } from '../../hooks/useSession';
import { useChangeTaskStatus, useDeleteTask, useTasks } from '../../hooks/useTasks';
import { readPageSize } from '../../utils/pagination';
import { isFamilyAdmin } from '../../utils/session';
import { hasTaskFilters, withTaskStatus } from '../../utils/tasks';
import TaskDetailsDrawer from './TaskDetailsDrawer';
import TaskFilters from './TaskFilters';
import TaskFormModal from './TaskFormModal';
import TaskPageHeader from './TaskPageHeader';
import TaskSummaryCards from './TaskSummaryCards';
import { TASK_COLUMNS } from './taskColumns';

const FORM_ACTIONS = [TASK_ACTION.add, TASK_ACTION.edit];

const EMPTY_MESSAGES = {
  empty: {
    title: 'No tasks yet',
    description: 'Add a chore or errand with a due date. Renewals and maintenance visits show up here on their own.',
  },
  noMatches: { title: 'No tasks match', description: 'Try a different search, or clear the filters.' },
};

export default function TasksPage() {
  const { user } = useSession();
  const { page, search, filters, setPage, setSearch, setFilter } = useListParams(Object.values(TASK_FILTERS));
  const tasksQuery = useTasks({ page, search, filters });
  const changeStatus = useChangeTaskStatus();
  const deleteTask = useDeleteTask();
  // null: closed; { action, task }: the drawer (view) or dialog for that action (task is null when adding).
  const [dialog, setDialog] = useState(null);

  const isAdmin = isFamilyAdmin(user);
  const tasks = tasksQuery.data?.tasks ?? [];
  const pageSize = readPageSize(filters[TASK_FILTERS.pageSize]);
  // The drawer reads the task from the current page, so a change made anywhere shows in it at once.
  // The saved copy covers a task that has just left this page (a new status outside the filter).
  const viewedTask =
    dialog?.action === TASK_ACTION.view ? (tasks.find((task) => task.id === dialog.task.id) ?? dialog.task) : null;
  const statusError = changeStatus.isError
    ? `Could not change the status of "${changeStatus.variables.title}". ${changeStatus.error.message}`
    : '';
  const tableContext = {
    onAction: openDialog,
    onStatusChange: changeTaskStatus,
  };

  function openDialog(action, task) {
    setDialog({ action, task });
  }

  function changeTaskStatus(task, status) {
    changeStatus.mutate({ id: task.id, status, title: task.title });
  }

  function changeViewedTaskStatus(task, status) {
    changeTaskStatus(task, status);
    openDialog(TASK_ACTION.view, withTaskStatus(task, status));
  }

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
      <TaskPageHeader isAdmin={isAdmin} onAddTask={() => openDialog(TASK_ACTION.add, null)} />

      <TaskSummaryCards
        summary={tasksQuery.data?.summary}
        isLoading={tasksQuery.isPending}
        activeStatus={filters[TASK_FILTERS.status]}
        onSelectStatus={(status) => setFilter(TASK_FILTERS.status, status)}
      />

      <Card className="table-panel">
        <PanelHeader
          icon={ListChecksIcon}
          title={isAdmin ? 'All tasks' : 'Your tasks'}
          subtitle={
            isAdmin
              ? 'Every task in the family. Search by task or details.'
              : 'Assigned to you or added by you. Search by task or details.'
          }
        >
          <SearchInput value={search} onSearch={setSearch} placeholder="Search tasks" label="Search tasks" />
        </PanelHeader>
        <TaskFilters filters={filters} onChange={setFilter} isAdmin={isAdmin} />

        {filters[TASK_FILTERS.record] && (
          <SingleRecordNotice noun="task" onShowAll={() => setFilter(TASK_FILTERS.record, '')} />
        )}
        <Alert>{statusError}</Alert>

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
              skeletonRows={pageSize}
              emptyState={
                <ListEmptyState
                  page={page}
                  hasFilters={hasTaskFilters(search, filters)}
                  onFirstPage={() => setPage(1)}
                  {...EMPTY_MESSAGES}
                />
              }
            />
            <Pagination
              pagination={tasksQuery.data?.pagination}
              onPageChange={setPage}
              disabled={tasksQuery.isPlaceholderData}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              onPageSizeChange={(size) => setFilter(TASK_FILTERS.pageSize, size === DEFAULT_PAGE_SIZE ? '' : size)}
            />
          </>
        )}
      </Card>

      {viewedTask && (
        <TaskDetailsDrawer
          task={viewedTask}
          statusError={changeStatus.variables?.id === viewedTask.id ? statusError : ''}
          onStatusChange={changeViewedTaskStatus}
          onAction={openDialog}
          onClose={closeDialog}
        />
      )}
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
