import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '../constants/queryKeys';
import { invalidateDatedRecords } from '../queryClient';
import { changeTaskStatus, createTask, deleteTask, fetchTasks, updateTask } from '../services/tasks';
import { toTaskListQuery, withTaskStatus } from '../utils/tasks';

/** `filters`: the list's URL params, keyed by TASK_FILTERS; toTaskListQuery turns them into the API's. */
export function useTasks({ page, search, filters }) {
  const params = toTaskListQuery({ page, search, filters });
  return useQuery({
    queryKey: [...QUERY_KEYS.taskList, params],
    queryFn: () => fetchTasks(params),
    placeholderData: keepPreviousData,
  });
}

// Any change can move a task between statuses, so the counts and every filtered page refresh.
// Failures refresh too: a 403 or 404 usually means someone else changed the task first.
function useTaskMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => invalidateDatedRecords(queryClient, QUERY_KEYS.tasks),
  });
}

export function useCreateTask() {
  return useTaskMutation(createTask);
}

export function useUpdateTask() {
  return useTaskMutation(updateTask);
}

export function useDeleteTask() {
  return useTaskMutation(deleteTask);
}

/** Shows the new status at once; puts every cached page back if the API refuses it. */
export function useChangeTaskStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: changeTaskStatus,
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.taskList });
      const previousPages = queryClient.getQueriesData({ queryKey: QUERY_KEYS.taskList });
      queryClient.setQueriesData({ queryKey: QUERY_KEYS.taskList }, (data) =>
        data ? { ...data, tasks: data.tasks.map((task) => (task.id === id ? withTaskStatus(task, status) : task)) } : data
      );
      return { previousPages };
    },
    onError: (_error, _variables, context) => {
      context?.previousPages.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
    },
    onSettled: () => invalidateDatedRecords(queryClient, QUERY_KEYS.tasks),
  });
}
