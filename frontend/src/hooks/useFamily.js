import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '../constants/queryKeys';
import { DEFAULT_PAGE_SIZE } from '../constants/ui';
import {
  addFamilyMember,
  createFamily,
  deleteFamily,
  fetchFamilyMembers,
  fetchFamilyOverview,
  joinFamily,
  removeFamilyMember,
  resendMemberInvite,
  updateFamily,
  updateFamilyMember,
} from '../services/family';
import { clearCachedRecords, refreshSession, updateSession } from '../services/session';

function useInvalidateFamily() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.family });
}

export function useFamilyOverview() {
  return useQuery({ queryKey: QUERY_KEYS.familyOverview, queryFn: fetchFamilyOverview });
}

export function useFamilyMembers({ page, search, role }) {
  return useQuery({
    queryKey: [...QUERY_KEYS.familyMembers, { page, search, role }],
    queryFn: () => fetchFamilyMembers({ page, page_size: DEFAULT_PAGE_SIZE, search, role }),
    placeholderData: keepPreviousData,
  });
}

// The session is refreshed only when the user leaves the invite-code step,
// otherwise the route guard would send them to the dashboard before they see the code.
export function useCreateFamily() {
  return useMutation({ mutationFn: createFamily });
}

/** Loads the new family into the session; the route guard then moves the user into the app. */
export function useFinishFamilySetup() {
  return useMutation({ mutationFn: refreshSession });
}

export function useJoinFamily() {
  return useMutation({ mutationFn: joinFamily, onSuccess: () => refreshSession() });
}

export function useUpdateFamily() {
  const invalidateFamily = useInvalidateFamily();
  return useMutation({
    mutationFn: updateFamily,
    onSuccess: (data) => {
      updateSession({ family: data.family });
      return invalidateFamily();
    },
  });
}

export function useUpdateFamilyMember() {
  const invalidateFamily = useInvalidateFamily();
  return useMutation({
    mutationFn: updateFamilyMember,
    onSuccess: () => Promise.all([invalidateFamily(), refreshSession()]),
  });
}

export function useRemoveFamilyMember() {
  const queryClient = useQueryClient();
  const invalidateFamily = useInvalidateFamily();
  return useMutation({
    mutationFn: removeFamilyMember,
    // A removed member's emergency card leaves the family list, documents they owned lose their owner,
    // and the dashboard counts one member fewer.
    onSuccess: () =>
      Promise.all([
        invalidateFamily(),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.emergency }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.documents }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard }),
      ]),
  });
}

export function useAddFamilyMember() {
  const queryClient = useQueryClient();
  const invalidateFamily = useInvalidateFamily();
  return useMutation({
    mutationFn: addFamilyMember,
    // The new member also shows in the dashboard's member count.
    onSuccess: () =>
      Promise.all([invalidateFamily(), queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })]),
  });
}

export function useResendMemberInvite() {
  return useMutation({ mutationFn: resendMemberInvite });
}

export function useDeleteFamily() {
  return useMutation({
    mutationFn: deleteFamily,
    // The refreshed session has no family, so the route guard sends the user to create or join one;
    // only then is the deleted family's data dropped, so the page isn't left refetching it.
    onSuccess: async () => {
      await refreshSession();
      clearCachedRecords();
    },
  });
}
