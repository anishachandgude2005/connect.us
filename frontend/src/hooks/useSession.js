import { useQuery } from '@tanstack/react-query';
import { getStoredToken } from '../api';
import { QUERY_KEYS } from '../constants/queryKeys';
import { fetchSession } from '../services/session';

export function useSession() {
  const hasToken = Boolean(getStoredToken());
  const query = useQuery({
    queryKey: QUERY_KEYS.session,
    queryFn: fetchSession,
    enabled: hasToken,
  });

  return {
    user: query.data?.user ?? null,
    family: query.data?.family ?? null,
    isLoading: hasToken && query.isPending,
    error: hasToken && !query.data ? query.error : null,
    retry: query.refetch,
  };
}

export function useDevVerificationCode() {
  const { data } = useQuery({
    queryKey: QUERY_KEYS.devVerificationCode,
    queryFn: () => '',
    enabled: false,
  });
  return data || '';
}
