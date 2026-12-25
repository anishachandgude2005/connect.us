import { QueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from './constants/queryKeys';

const MAX_QUERY_RETRIES = 2;

function shouldRetry(failureCount, error) {
  const isClientError = error?.status >= 400 && error?.status < 500;
  return !isClientError && failureCount < MAX_QUERY_RETRIES;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: shouldRetry,
    },
    mutations: {
      retry: false,
    },
  },
});

// Queries built from more than one module: automatic tasks follow documents and maintenance visits,
// and the calendar shows tasks, documents, appliances and visits together.
const DATED_RECORD_QUERY_KEYS = [QUERY_KEYS.tasks, QUERY_KEYS.calendar];

/** After a task, document, appliance or visit changes: refreshes `queryKey` and every query built from them. */
export function invalidateDatedRecords(client, queryKey) {
  const queryKeys = [queryKey, ...DATED_RECORD_QUERY_KEYS.filter((key) => key !== queryKey)];
  return Promise.all(queryKeys.map((key) => client.invalidateQueries({ queryKey: key })));
}
