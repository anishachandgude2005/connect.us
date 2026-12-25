import { QueryClient } from '@tanstack/react-query';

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
