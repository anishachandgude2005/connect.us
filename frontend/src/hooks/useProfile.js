import { useMutation, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '../constants/queryKeys';
import { updateProfile } from '../services/profile';
import { updateSession } from '../services/session';

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (data) => {
      updateSession({ user: data.user });
      // Name and relation also appear in the members table and on emergency cards.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.family }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.emergency }),
      ]);
    },
  });
}
