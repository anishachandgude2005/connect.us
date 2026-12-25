import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '../constants/queryKeys';
import { invalidateWithDashboard } from '../queryClient';
import { DEFAULT_PAGE_SIZE } from '../constants/ui';
import {
  changePurchaseStatus,
  createPurchase,
  deletePurchase,
  fetchPurchases,
  updatePurchase,
} from '../services/purchases';

/** `filters`: { status, priority }, named as the API expects them. */
export function usePurchases({ page, search, filters }) {
  return useQuery({
    queryKey: [...QUERY_KEYS.purchaseList, { page, search, ...filters }],
    queryFn: () => fetchPurchases({ page, page_size: DEFAULT_PAGE_SIZE, search, ...filters }),
    placeholderData: keepPreviousData,
  });
}

// Any change can move a request between statuses, so the counts and every filtered page refresh.
// Failures refresh too: a 409 or 403 usually means another admin already acted on the request.
function usePurchaseMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => invalidateWithDashboard(queryClient, QUERY_KEYS.purchases),
  });
}

export function useCreatePurchase() {
  return usePurchaseMutation(createPurchase);
}

export function useUpdatePurchase() {
  return usePurchaseMutation(updatePurchase);
}

export function useChangePurchaseStatus() {
  return usePurchaseMutation(changePurchaseStatus);
}

export function useDeletePurchase() {
  return usePurchaseMutation(deletePurchase);
}
