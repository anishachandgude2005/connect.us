import { useState } from 'react';
import '../../styles/Modules.css';
import { CircleCheckIcon, ClockIcon, PlusIcon, ShoppingBagIcon, XIcon } from '../../components/Icons';
import { PurchasesIllustration } from '../../components/Illustrations';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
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
import { PRIORITIES } from '../../constants/priority';
import {
  PURCHASE_ACTION,
  PURCHASE_FILTERS,
  PURCHASE_STATUS,
  PURCHASE_STATUS_BADGE_VARIANT,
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

// The counts cover the whole family and ignore the table's search and filters. Each card's tone
// matches its status badge in the table.
const SUMMARY_CARDS = [
  { key: PURCHASE_STATUS.pending, label: 'Waiting for review', icon: ClockIcon },
  { key: PURCHASE_STATUS.approved, label: 'Approved, not bought yet', icon: CircleCheckIcon },
  { key: PURCHASE_STATUS.bought, label: 'Bought', icon: ShoppingBagIcon },
  { key: PURCHASE_STATUS.rejected, label: 'Rejected', icon: XIcon },
].map((card) => ({ ...card, tone: PURCHASE_STATUS_BADGE_VARIANT[card.key] }));

const PRIORITY_FILTER_OPTIONS = [
  { value: '', label: 'Any priority' },
  ...PRIORITIES.map((priority) => ({ value: priority, label: priority })),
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
      <ModuleBanner
        icon={ShoppingBagIcon}
        eyebrow="PURCHASE REQUESTS"
        title="Things to buy"
        description="Anyone can ask for something the family needs. An admin approves or rejects it, then marks it bought."
        actions={
          <Button startIcon={PlusIcon} onClick={() => setDialog({ action: PURCHASE_ACTION.add, purchase: null })}>
            New request
          </Button>
        }
        illustration={PurchasesIllustration}
      />

      <StatCards cards={SUMMARY_CARDS} values={purchasesQuery.data?.summary} isLoading={purchasesQuery.isPending} />

      <Card className="table-panel">
        <PanelHeader icon={ShoppingBagIcon} title="Requests" subtitle="Newest first. Search by item or notes.">
          <SearchInput value={search} onSearch={setSearch} placeholder="Search requests" label="Search requests" />
        </PanelHeader>
        <div className="table-toolbar table-toolbar--filters">
          <FilterPills
            label="Filter by status"
            options={PURCHASE_STATUS_FILTER_OPTIONS}
            value={filters[PURCHASE_FILTERS.status]}
            onChange={(status) => setFilter(PURCHASE_FILTERS.status, status)}
          />
          <FilterSelect
            label="Filter by priority"
            options={PRIORITY_FILTER_OPTIONS}
            value={filters[PURCHASE_FILTERS.priority]}
            onChange={(priority) => setFilter(PURCHASE_FILTERS.priority, priority)}
          />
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
      </Card>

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
