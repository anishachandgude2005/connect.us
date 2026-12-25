import { useState } from 'react';
import '../../styles/Modules.css';
import Button from '../../components/ui/Button';
import DataTable from '../../components/ui/DataTable';
import ErrorState from '../../components/ui/ErrorState';
import ListEmptyState from '../../components/ui/ListEmptyState';
import Pagination from '../../components/ui/Pagination';
import SearchInput from '../../components/ui/SearchInput';
import StatCards from '../../components/ui/StatCards';
import {
  AMC_FILTER_OPTIONS,
  APPLIANCE_FILTERS,
  SERVICE_FILTER_OPTIONS,
  WARRANTY_FILTER_OPTIONS,
} from '../../constants/appliances';
import { EXPIRY_WARNING_DAYS } from '../../constants/expiry';
import { DEFAULT_PAGE_SIZE } from '../../constants/ui';
import { useAppliances } from '../../hooks/useAppliances';
import { useListParams } from '../../hooks/useListParams';
import { useSession } from '../../hooks/useSession';
import { isFamilyAdmin } from '../../utils/session';
import ApplianceFormModal from './ApplianceFormModal';
import { APPLIANCE_COLUMNS } from './applianceColumns';
import DeleteApplianceDialog from './DeleteApplianceDialog';

// The summary counts the whole family and ignores the table's search and filters.
const SUMMARY_CARDS = [
  { key: 'total', label: 'Appliances' },
  { key: 'warranty_expiring_soon', label: `Warranty ending within ${EXPIRY_WARNING_DAYS} days` },
  { key: 'amc_expiring_soon', label: `AMC ending within ${EXPIRY_WARNING_DAYS} days` },
  { key: 'maintenance_overdue', label: 'Overdue maintenance' },
];

const TABLE_FILTERS = [
  { name: APPLIANCE_FILTERS.warrantyStatus, label: 'Filter by warranty', options: WARRANTY_FILTER_OPTIONS },
  { name: APPLIANCE_FILTERS.amcStatus, label: 'Filter by AMC', options: AMC_FILTER_OPTIONS },
  { name: APPLIANCE_FILTERS.service, label: 'Filter by service', options: SERVICE_FILTER_OPTIONS },
];

const EMPTY_MESSAGES = {
  empty: {
    title: 'No appliances yet',
    description: 'Add your appliances to keep warranty, AMC and service history in one place.',
  },
  noMatches: { title: 'No appliances match', description: 'Try a different search, or clear the filters.' },
};

export default function AppliancesPage() {
  const { user } = useSession();
  const isAdmin = isFamilyAdmin(user);
  const { page, search, filters, setPage, setSearch, setFilter } = useListParams(Object.values(APPLIANCE_FILTERS));
  const appliancesQuery = useAppliances({ page, search, filters });
  // null: closed; { appliance: null }: adding; { appliance }: editing.
  const [formTarget, setFormTarget] = useState(null);
  const [deletingAppliance, setDeletingAppliance] = useState(null);

  const appliances = appliancesQuery.data?.appliances ?? [];
  const hasFilters = Boolean(search || Object.values(filters).some(Boolean));
  const tableContext = { isAdmin, onEdit: (appliance) => setFormTarget({ appliance }), onDelete: setDeletingAppliance };

  function handleDeleted() {
    setDeletingAppliance(null);
    // Deleting the only row of a later page would otherwise leave an empty page behind.
    if (appliances.length === 1 && page > 1) setPage(page - 1);
  }

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">HOME APPLIANCES</div>
          <h2 className="module-banner-title">Appliances and maintenance</h2>
          <p className="module-banner-sub">
            Warranty and AMC cover for everything at home, with each appliance&apos;s service and repair history.
          </p>
        </div>
        {isAdmin && (
          <div className="module-banner-actions">
            <Button onClick={() => setFormTarget({ appliance: null })}>Add appliance</Button>
          </div>
        )}
      </section>

      <StatCards cards={SUMMARY_CARDS} values={appliancesQuery.data?.summary} isLoading={appliancesQuery.isPending} />

      <section className="card table-panel">
        <div className="table-toolbar">
          <div>
            <h3 className="panel-title">Appliances</h3>
            <p className="panel-subtitle">Search by name, brand or serial number.</p>
          </div>
          <div className="table-toolbar">
            {TABLE_FILTERS.map(({ name, label, options }) => (
              <select
                key={name}
                className="form-select toolbar-select"
                aria-label={label}
                value={filters[name]}
                onChange={(event) => setFilter(name, event.target.value)}
              >
                {options.map((option) => (
                  <option key={option.value || 'all'} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ))}
            <SearchInput value={search} onSearch={setSearch} placeholder="Search appliances" label="Search appliances" />
          </div>
        </div>

        {appliancesQuery.isError ? (
          <ErrorState
            title="Could not load appliances"
            error={appliancesQuery.error}
            onRetry={appliancesQuery.refetch}
            retrying={appliancesQuery.isFetching}
          />
        ) : (
          <>
            <DataTable
              caption="Family appliances"
              columns={APPLIANCE_COLUMNS}
              rows={appliances}
              context={tableContext}
              isLoading={appliancesQuery.isPending}
              isRefreshing={appliancesQuery.isPlaceholderData}
              skeletonRows={DEFAULT_PAGE_SIZE}
              emptyState={
                <ListEmptyState page={page} hasFilters={hasFilters} onFirstPage={() => setPage(1)} {...EMPTY_MESSAGES} />
              }
            />
            <Pagination
              pagination={appliancesQuery.data?.pagination}
              onPageChange={setPage}
              disabled={appliancesQuery.isPlaceholderData}
            />
          </>
        )}
      </section>

      {formTarget && <ApplianceFormModal appliance={formTarget.appliance} onClose={() => setFormTarget(null)} />}
      {deletingAppliance && (
        <DeleteApplianceDialog
          appliance={deletingAppliance}
          onClose={() => setDeletingAppliance(null)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
