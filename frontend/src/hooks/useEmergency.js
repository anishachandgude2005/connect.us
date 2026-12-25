import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EMERGENCY_PAGE_SIZE } from '../constants/emergency';
import { QUERY_KEYS } from '../constants/queryKeys';
import {
  addEmergencyContact,
  fetchEmergencyProfiles,
  fetchMyEmergencyProfile,
  removeEmergencyContact,
  saveMyEmergencyProfile,
  updateEmergencyContact,
} from '../services/emergency';

export function useEmergencyProfiles({ page, search, status }) {
  return useQuery({
    queryKey: [...QUERY_KEYS.emergencyProfiles, { page, search, status }],
    queryFn: () => fetchEmergencyProfiles({ page, page_size: EMERGENCY_PAGE_SIZE, search, status }),
    placeholderData: keepPreviousData,
  });
}

export function useMyEmergencyProfile() {
  return useQuery({ queryKey: QUERY_KEYS.myEmergencyProfile, queryFn: fetchMyEmergencyProfile });
}

// Any change to your own details also changes your card in the family list.
function useEmergencyMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.emergency }),
  });
}

export function useSaveMyEmergencyProfile() {
  return useEmergencyMutation(saveMyEmergencyProfile);
}

export function useAddEmergencyContact() {
  return useEmergencyMutation(addEmergencyContact);
}

export function useUpdateEmergencyContact() {
  return useEmergencyMutation(updateEmergencyContact);
}

export function useRemoveEmergencyContact() {
  return useEmergencyMutation(removeEmergencyContact);
}
