import { useQuery } from '@tanstack/react-query';
import { QUERY_KEYS } from '../constants/queryKeys';
import { fetchDashboard } from '../services/dashboard';

/** Counts, today's agenda, upcoming dates, the viewer's tasks and recent activity, in one request. */
export function useDashboard() {
  return useQuery({ queryKey: QUERY_KEYS.dashboard, queryFn: fetchDashboard });
}
