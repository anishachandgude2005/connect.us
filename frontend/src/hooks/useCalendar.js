import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '../constants/queryKeys';
import { createEvent, deleteEvent, fetchCalendar, updateEvent } from '../services/calendar';

/** The items for one visible range, e.g. a month: { from, to } as 'YYYY-MM-DD'. */
export function useCalendar({ from, to }) {
  return useQuery({
    queryKey: [...QUERY_KEYS.calendar, { from, to }],
    queryFn: () => fetchCalendar({ from, to }),
    placeholderData: keepPreviousData,
  });
}

// An event can fall in any cached month (yearly ones in all of them), so every range refreshes.
function useEventMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.calendar }),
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
