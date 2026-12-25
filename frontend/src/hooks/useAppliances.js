import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '../constants/queryKeys';
import { invalidateDatedRecords } from '../queryClient';
import { DEFAULT_PAGE_SIZE } from '../constants/ui';
import {
  cancelMaintenanceRecord,
  completeMaintenanceRecord,
  createAppliance,
  createMaintenanceRecord,
  deleteAppliance,
  deleteMaintenanceRecord,
  fetchAppliance,
  fetchAppliances,
  fetchMaintenanceRecords,
  updateAppliance,
  updateMaintenanceRecord,
} from '../services/appliances';

/** `filters`: { warranty_status, amc_status }, named as the API expects them. */
export function useAppliances({ page, search, filters }) {
  return useQuery({
    queryKey: [...QUERY_KEYS.applianceList, { page, search, ...filters }],
    queryFn: () => fetchAppliances({ page, page_size: DEFAULT_PAGE_SIZE, search, ...filters }),
    placeholderData: keepPreviousData,
  });
}

export function useAppliance(applianceId) {
  return useQuery({
    queryKey: [...QUERY_KEYS.applianceDetail, applianceId],
    queryFn: () => fetchAppliance(applianceId),
  });
}

/** `filters`: { status, maintenance_type }. */
export function useMaintenanceRecords(applianceId, { page, filters }) {
  return useQuery({
    queryKey: [...QUERY_KEYS.maintenanceRecords, applianceId, { page, ...filters }],
    queryFn: () => fetchMaintenanceRecords(applianceId, { page, page_size: DEFAULT_PAGE_SIZE, ...filters }),
    placeholderData: keepPreviousData,
  });
}

// One change moves the summary, an appliance's next visit and its history together.
function useApplianceMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => invalidateDatedRecords(queryClient, QUERY_KEYS.appliances),
  });
}

export function useCreateAppliance() {
  return useApplianceMutation(createAppliance);
}

export function useUpdateAppliance() {
  return useApplianceMutation(updateAppliance);
}

export function useDeleteAppliance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAppliance,
    // Only the list: refetching the deleted appliance's own page would just answer "not found"
    // while that page is still on screen.
    onSuccess: () => invalidateDatedRecords(queryClient, QUERY_KEYS.applianceList),
  });
}

export function useCreateMaintenanceRecord() {
  return useApplianceMutation(createMaintenanceRecord);
}

export function useUpdateMaintenanceRecord() {
  return useApplianceMutation(updateMaintenanceRecord);
}

export function useCompleteMaintenanceRecord() {
  return useApplianceMutation(completeMaintenanceRecord);
}

export function useCancelMaintenanceRecord() {
  return useApplianceMutation(cancelMaintenanceRecord);
}

export function useDeleteMaintenanceRecord() {
  return useApplianceMutation(deleteMaintenanceRecord);
}
