import { useState } from 'react';
import '../../styles/Modules.css';
import { AlertCircleIcon, CircleCheckIcon, ClockIcon, FileTextIcon, PlusIcon } from '../../components/Icons';
import { DocumentsIllustration } from '../../components/Illustrations';
import OwnerSelect from '../../components/OwnerSelect';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DataTable from '../../components/ui/DataTable';
import ErrorState from '../../components/ui/ErrorState';
import FilterPills from '../../components/ui/FilterPills';
import FilterSelect from '../../components/ui/FilterSelect';
import ListEmptyState from '../../components/ui/ListEmptyState';
import ModuleBanner from '../../components/ui/ModuleBanner';
import Pagination from '../../components/ui/Pagination';
import PanelHeader from '../../components/ui/PanelHeader';
import SearchInput from '../../components/ui/SearchInput';
import SingleRecordNotice from '../../components/ui/SingleRecordNotice';
import StatCards from '../../components/ui/StatCards';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_FILTERS,
  EXPIRY_STATUS_FILTER_OPTIONS,
} from '../../constants/documents';
import { EXPIRY_STATUS, EXPIRY_STATUS_BADGE_VARIANT, EXPIRY_WARNING_DAYS } from '../../constants/expiry';
import { DEFAULT_PAGE_SIZE } from '../../constants/ui';
import { useDeleteDocument, useDocuments } from '../../hooks/useDocuments';
import { useListParams } from '../../hooks/useListParams';
import DocumentFormModal from './DocumentFormModal';
import { DOCUMENT_COLUMNS } from './documentColumns';

// The summary counts the whole family and ignores the table's search and filters. Each card's tone
// matches its status badge in the table.
const SUMMARY_CARDS = [
  { key: 'total', label: 'All documents', icon: FileTextIcon },
  {
    key: EXPIRY_STATUS.valid,
    label: 'Valid',
    icon: CircleCheckIcon,
    tone: EXPIRY_STATUS_BADGE_VARIANT[EXPIRY_STATUS.valid],
  },
  {
    key: EXPIRY_STATUS.expiringSoon,
    label: `Expiring within ${EXPIRY_WARNING_DAYS} days`,
    icon: ClockIcon,
    tone: EXPIRY_STATUS_BADGE_VARIANT[EXPIRY_STATUS.expiringSoon],
  },
  {
    key: EXPIRY_STATUS.expired,
    label: 'Expired',
    icon: AlertCircleIcon,
    tone: EXPIRY_STATUS_BADGE_VARIANT[EXPIRY_STATUS.expired],
  },
];

const CATEGORY_FILTER_OPTIONS = [
  { value: '', label: 'All categories' },
  ...DOCUMENT_CATEGORIES.map((category) => ({ value: category, label: category })),
];

const EMPTY_MESSAGES = {
  empty: {
    title: 'No documents yet',
    description: 'Add passports, insurance policies and other papers so everyone knows where they are and when they expire.',
  },
  noMatches: { title: 'No documents match', description: 'Try a different search, or clear the filters.' },
};

export default function DocumentsPage() {
  const { page, search, filters, setPage, setSearch, setFilter } = useListParams(Object.values(DOCUMENT_FILTERS));
  const documentsQuery = useDocuments({ page, search, filters });
  const deleteDocument = useDeleteDocument();
  // null: closed; { document: null }: adding; { document }: editing.
  const [formTarget, setFormTarget] = useState(null);
  const [deletingDocument, setDeletingDocument] = useState(null);

  const documents = documentsQuery.data?.documents ?? [];
  const hasFilters = Boolean(search || Object.values(filters).some(Boolean));
  const tableContext = { onEdit: (document) => setFormTarget({ document }), onDelete: setDeletingDocument };

  function closeDeleteDialog() {
    setDeletingDocument(null);
    deleteDocument.reset();
  }

  function handleConfirmDelete() {
    deleteDocument.mutate(deletingDocument.id, {
      onSuccess: () => {
        closeDeleteDialog();
        // Deleting the only row of a later page would otherwise leave an empty page behind.
        if (documents.length === 1 && page > 1) setPage(page - 1);
      },
    });
  }

  return (
    <div className="module-page">
      <ModuleBanner
        icon={FileTextIcon}
        eyebrow="DOCUMENT VAULT"
        title="Family documents"
        description="Where each important paper is kept, who it belongs to and when it expires, so nothing lapses unnoticed."
        actions={
          <Button startIcon={PlusIcon} onClick={() => setFormTarget({ document: null })}>
            Add document
          </Button>
        }
        illustration={DocumentsIllustration}
      />

      <StatCards cards={SUMMARY_CARDS} values={documentsQuery.data?.summary} isLoading={documentsQuery.isPending} />

      <Card className="table-panel">
        <PanelHeader icon={FileTextIcon} title="Documents" subtitle="Soonest expiry first. Search by title or notes.">
          <SearchInput value={search} onSearch={setSearch} placeholder="Search documents" label="Search documents" />
        </PanelHeader>
        <div className="table-toolbar table-toolbar--filters">
          <FilterPills
            label="Filter by expiry"
            options={EXPIRY_STATUS_FILTER_OPTIONS}
            value={filters[DOCUMENT_FILTERS.expiryStatus]}
            onChange={(status) => setFilter(DOCUMENT_FILTERS.expiryStatus, status)}
          />
          <div className="table-toolbar">
            <FilterSelect
              label="Filter by category"
              options={CATEGORY_FILTER_OPTIONS}
              value={filters[DOCUMENT_FILTERS.category]}
              onChange={(category) => setFilter(DOCUMENT_FILTERS.category, category)}
            />
            <OwnerSelect
              size="small"
              fullWidth={false}
              className="filter-select"
              aria-label="Filter by owner"
              value={filters[DOCUMENT_FILTERS.ownerId]}
              onChange={(event) => setFilter(DOCUMENT_FILTERS.ownerId, event.target.value)}
              emptyLabel="Any owner"
            />
          </div>
        </div>

        {filters[DOCUMENT_FILTERS.record] && (
          <SingleRecordNotice noun="document" onShowAll={() => setFilter(DOCUMENT_FILTERS.record, '')} />
        )}

        {documentsQuery.isError ? (
          <ErrorState
            title="Could not load documents"
            error={documentsQuery.error}
            onRetry={documentsQuery.refetch}
            retrying={documentsQuery.isFetching}
          />
        ) : (
          <>
            <DataTable
              caption="Family documents"
              columns={DOCUMENT_COLUMNS}
              rows={documents}
              context={tableContext}
              isLoading={documentsQuery.isPending}
              isRefreshing={documentsQuery.isPlaceholderData}
              skeletonRows={DEFAULT_PAGE_SIZE}
              emptyState={
                <ListEmptyState
                  page={page}
                  hasFilters={hasFilters}
                  onFirstPage={() => setPage(1)}
                  {...EMPTY_MESSAGES}
                />
              }
            />
            <Pagination
              pagination={documentsQuery.data?.pagination}
              onPageChange={setPage}
              disabled={documentsQuery.isPlaceholderData}
            />
          </>
        )}
      </Card>

      {formTarget && <DocumentFormModal document={formTarget.document} onClose={() => setFormTarget(null)} />}
      {deletingDocument && (
        <ConfirmDialog
          title="Delete document"
          message={`Delete "${deletingDocument.title}"? Its open renewal task is removed too; completed renewals stay in Tasks.`}
          confirmLabel="Delete document"
          onConfirm={handleConfirmDelete}
          onCancel={closeDeleteDialog}
          loading={deleteDocument.isPending}
          error={deleteDocument.error?.message}
        />
      )}
    </div>
  );
}
