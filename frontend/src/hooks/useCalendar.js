import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '../constants/queryKeys';
import { invalidateWithDashboard } from '../queryClient';
import { createEvent, deleteEvent, fetchCalendar, updateEvent } from '../services/calendar';

/** The items for one visible range, e.g. a month: { from, to } as 'YYYY-MM-DD'. */
export function useCalendar({ from, to }) {
  return useQuery({
    queryKey: [...QUERY_KEYS.calendar, { from, to }],
    queryFn: () => fetchCalendar({ from, to }),
    placeholderData: keepPreviousData,
  });
}

// An event can fall in any cached month (yearly ones in all of them), so every range refreshes, and so
// does the dashboard's agenda.
function useEventMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => invalidateWithDashboard(queryClient, QUERY_KEYS.calendar),
  });
}

export function useCreateEvent() {
  return useEventMutation(createEvent);
}

export function useUpdateEvent() {
  return useEventMutation(updateEvent);
}

export function useDeleteEvent() {
  return useEventMutation(deleteEvent);
}
