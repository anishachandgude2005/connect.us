import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '../constants/queryKeys';
import { invalidateDatedRecords } from '../queryClient';
import { DEFAULT_PAGE_SIZE } from '../constants/ui';
import { createDocument, deleteDocument, fetchDocuments, updateDocument } from '../services/documents';

/** `filters`: { expiry_status, category, owner_id }, named as the API expects them. */
export function useDocuments({ page, search, filters }) {
  return useQuery({
    queryKey: [...QUERY_KEYS.documentList, { page, search, ...filters }],
    queryFn: () => fetchDocuments({ page, page_size: DEFAULT_PAGE_SIZE, search, ...filters }),
    placeholderData: keepPreviousData,
  });
}

// A change can move a document between statuses, so the summary and every filtered page refresh.
function useDocumentMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => invalidateDatedRecords(queryClient, QUERY_KEYS.documents),
  });
}

export function useCreateDocument() {
  return useDocumentMutation(createDocument);
}

export function useUpdateDocument() {
  return useDocumentMutation(updateDocument);
}

export function useDeleteDocument() {
  return useDocumentMutation(deleteDocument);
}
