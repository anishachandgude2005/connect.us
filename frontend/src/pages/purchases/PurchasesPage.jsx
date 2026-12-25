import { useState } from 'react';
import '../../styles/Modules.css';
import Button from '../../components/ui/Button';
import DataTable from '../../components/ui/DataTable';
import ErrorState from '../../components/ui/ErrorState';
import FilterPills from '../../components/ui/FilterPills';
import ListEmptyState from '../../components/ui/ListEmptyState';
import Pagination from '../../components/ui/Pagination';
import SearchInput from '../../components/ui/SearchInput';
import SingleRecordNotice from '../../components/ui/SingleRecordNotice';
import StatCards from '../../components/ui/StatCards';
import { PRIORITIES } from '../../constants/priority';
import {
  PURCHASE_ACTION,
  PURCHASE_FILTERS,
  PURCHASE_STATUS,
  PURCHASE_STATUS_FILTER_OPTIONS,
} from '../../constants/purchases';
import { DEFAULT_PAGE_SIZE } from '../../constants/ui';
import { useListParams } from '../../hooks/useListParams';
import { usePurchases } from '../../hooks/usePurchases';
import { useSession } from '../../hooks/useSession';
import { isFamilyAdmin } from '../../utils/session';
import PurchaseConfirmDialog from './PurchaseConfirmDialog';
import PurchaseFormModal from './PurchaseFormModal';
import ReviewPurchaseModal from './ReviewPurchaseModal';
import { PURCHASE_COLUMNS } from './purchaseColumns';

// The counts cover the whole family and ignore the table's search and filters.
const SUMMARY_CARDS = [
  { key: PURCHASE_STATUS.pending, label: 'Waiting for review' },
  { key: PURCHASE_STATUS.approved, label: 'Approved, not bought yet' },
  { key: PURCHASE_STATUS.bought, label: 'Bought' },
  { key: PURCHASE_STATUS.rejected, label: 'Rejected' },
];

const FORM_ACTIONS = [PURCHASE_ACTION.add, PURCHASE_ACTION.edit];
const CONFIRM_ACTIONS = [PURCHASE_ACTION.markBought, PURCHASE_ACTION.delete];

const EMPTY_MESSAGES = {
  empty: {
    title: 'No purchase requests yet',
    description: 'Ask for something the family needs, with a link to the product. An admin approves or rejects it.',
  },
  noMatches: { title: 'No requests match', description: 'Try a different search, or clear the filters.' },
};

export default function PurchasesPage() {
  const { user } = useSession();
  const { page, search, filters, setPage, setSearch, setFilter } = useListParams(Object.values(PURCHASE_FILTERS));
  const purchasesQuery = usePurchases({ page, search, filters });
  // null: closed; { action, purchase }: the dialog for that action (purchase is null when adding).
  const [dialog, setDialog] = useState(null);

  const isAdmin = isFamilyAdmin(user);
  const purchases = purchasesQuery.data?.purchases ?? [];
  const hasFilters = Boolean(search || Object.values(filters).some(Boolean));
  const tableContext = { isAdmin, onAction: (action, purchase) => setDialog({ action, purchase }) };
  const closeDialog = () => setDialog(null);

  function handleConfirmed(action) {
    closeDialog();
    // Deleting the only row of a later page would otherwise leave an empty page behind.
    if (action === PURCHASE_ACTION.delete && purchases.length === 1 && page > 1) setPage(page - 1);
  }

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">PURCHASE REQUESTS</div>
          <h2 className="module-banner-title">Things to buy</h2>
          <p className="module-banner-sub">
            Anyone can ask for something the family needs. An admin approves or rejects it, then marks it bought.
          </p>
        </div>
        <div className="module-banner-actions">
          <Button onClick={() => setDialog({ action: PURCHASE_ACTION.add, purchase: null })}>New request</Button>
        </div>
      </section>

      <StatCards cards={SUMMARY_CARDS} values={purchasesQuery.data?.summary} isLoading={purchasesQuery.isPending} />

      <section className="card table-panel">
        <div className="table-toolbar">
          <div>
            <h3 className="panel-title">Requests</h3>
            <p className="panel-subtitle">Newest first. Search by item or notes.</p>
          </div>
          <SearchInput value={search} onSearch={setSearch} placeholder="Search requests" label="Search requests" />
        </div>
        <div className="table-toolbar table-toolbar--filters">
          <FilterPills
            label="Filter by status"
            options={PURCHASE_STATUS_FILTER_OPTIONS}
            value={filters[PURCHASE_FILTERS.status]}
            onChange={(status) => setFilter(PURCHASE_FILTERS.status, status)}
          />
          <select
            className="form-select toolbar-select"
            aria-label="Filter by priority"
            value={filters[PURCHASE_FILTERS.priority]}
            onChange={(event) => setFilter(PURCHASE_FILTERS.priority, event.target.value)}
          >
            <option value="">Any priority</option>
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>
        </div>

        {filters[PURCHASE_FILTERS.record] && (
          <SingleRecordNotice noun="request" onShowAll={() => setFilter(PURCHASE_FILTERS.record, '')} />
        )}

        {purchasesQuery.isError ? (
          <ErrorState
            title="Could not load purchase requests"
            error={purchasesQuery.error}
            onRetry={purchasesQuery.refetch}
            retrying={purchasesQuery.isFetching}
          />
        ) : (
          <>
            <DataTable
              caption="Purchase requests"
              columns={PURCHASE_COLUMNS}
              rows={purchases}
              context={tableContext}
              isLoading={purchasesQuery.isPending}
              isRefreshing={purchasesQuery.isPlaceholderData}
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
              pagination={purchasesQuery.data?.pagination}
              onPageChange={setPage}
              disabled={purchasesQuery.isPlaceholderData}
            />
          </>
        )}
      </section>

      {FORM_ACTIONS.includes(dialog?.action) && (
        <PurchaseFormModal purchase={dialog.purchase} isAdmin={isAdmin} onClose={closeDialog} />
      )}
      {dialog?.action === PURCHASE_ACTION.review && (
        <ReviewPurchaseModal purchase={dialog.purchase} onClose={closeDialog} />
      )}
      {CONFIRM_ACTIONS.includes(dialog?.action) && (
        <PurchaseConfirmDialog
          action={dialog.action}
          purchase={dialog.purchase}
          onClose={closeDialog}
          onDone={handleConfirmed}
        />
      )}
    </div>
  );
}
