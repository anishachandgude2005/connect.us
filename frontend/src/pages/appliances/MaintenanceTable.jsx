import { useState } from 'react';
import Button from '../../components/ui/Button';
import DataTable from '../../components/ui/DataTable';
import ErrorState from '../../components/ui/ErrorState';
import FilterPills from '../../components/ui/FilterPills';
import ListEmptyState from '../../components/ui/ListEmptyState';
import Pagination from '../../components/ui/Pagination';
import {
  MAINTENANCE_ACTION,
  MAINTENANCE_FILTERS,
  MAINTENANCE_STATUS_FILTER_OPTIONS,
  MAINTENANCE_TYPES,
} from '../../constants/appliances';
import { DEFAULT_PAGE_SIZE } from '../../constants/ui';
import { useMaintenanceRecords } from '../../hooks/useAppliances';
import { useListParams } from '../../hooks/useListParams';
import CompleteMaintenanceModal from './CompleteMaintenanceModal';
import MaintenanceConfirmDialog from './MaintenanceConfirmDialog';
import MaintenanceFormModal from './MaintenanceFormModal';
import { MAINTENANCE_COLUMNS } from './maintenanceColumns';

const FORM_ACTIONS = [MAINTENANCE_ACTION.add, MAINTENANCE_ACTION.edit];
const CONFIRM_ACTIONS = [MAINTENANCE_ACTION.cancel, MAINTENANCE_ACTION.delete];

const EMPTY_MESSAGES = {
  empty: { title: 'No maintenance yet', description: 'Schedule the next service, or log a repair that already happened.' },
  noMatches: { title: 'No maintenance matches', description: 'Try another status or type.' },
};

/** The appliance's history, newest first, with its filters kept in the page URL. */
export default function MaintenanceTable({ applianceId, isAdmin }) {
  const { page, filters, setPage, setFilter } = useListParams(Object.values(MAINTENANCE_FILTERS));
  const recordsQuery = useMaintenanceRecords(applianceId, { page, filters });
  // null: closed; { action, record }: the dialog for that action (record is null when adding).
  const [dialog, setDialog] = useState(null);

  const records = recordsQuery.data?.maintenance_records ?? [];
  const tableContext = { isAdmin, onAction: (action, record) => setDialog({ action, record }) };
  const closeDialog = () => setDialog(null);

  function handleConfirmed(action) {
    closeDialog();
    // Deleting the only row of a later page would otherwise leave an empty page behind.
    if (action === MAINTENANCE_ACTION.delete && records.length === 1 && page > 1) setPage(page - 1);
  }

  return (
    <section className="card table-panel">
      <div className="table-toolbar">
        <div>
          <h3 className="panel-title">Maintenance history</h3>
          <p className="panel-subtitle">Services, repairs and inspections, newest first.</p>
        </div>
        {isAdmin && <Button onClick={() => setDialog({ action: MAINTENANCE_ACTION.add, record: null })}>Add maintenance</Button>}
      </div>
      <div className="table-toolbar table-toolbar--filters">
        <FilterPills
          label="Filter by status"
          options={MAINTENANCE_STATUS_FILTER_OPTIONS}
          value={filters[MAINTENANCE_FILTERS.status]}
          onChange={(status) => setFilter(MAINTENANCE_FILTERS.status, status)}
        />
        <select
          className="form-select toolbar-select"
          aria-label="Filter by type"
          value={filters[MAINTENANCE_FILTERS.maintenanceType]}
          onChange={(event) => setFilter(MAINTENANCE_FILTERS.maintenanceType, event.target.value)}
        >
          <option value="">All types</option>
          {MAINTENANCE_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      {recordsQuery.isError ? (
        <ErrorState
          title="Could not load the maintenance history"
          error={recordsQuery.error}
          onRetry={recordsQuery.refetch}
          retrying={recordsQuery.isFetching}
        />
      ) : (
        <>
          <DataTable
            caption="Maintenance history"
            columns={MAINTENANCE_COLUMNS}
            rows={records}
            context={tableContext}
            isLoading={recordsQuery.isPending}
            isRefreshing={recordsQuery.isPlaceholderData}
            skeletonRows={DEFAULT_PAGE_SIZE}
            emptyState={
              <ListEmptyState
                page={page}
                hasFilters={Object.values(filters).some(Boolean)}
                onFirstPage={() => setPage(1)}
                {...EMPTY_MESSAGES}
              />
            }
          />
          <Pagination
            pagination={recordsQuery.data?.pagination}
            onPageChange={setPage}
            disabled={recordsQuery.isPlaceholderData}
          />
        </>
      )}

      {FORM_ACTIONS.includes(dialog?.action) && (
        <MaintenanceFormModal applianceId={applianceId} record={dialog.record} onClose={closeDialog} />
      )}
      {dialog?.action === MAINTENANCE_ACTION.complete && (
        <CompleteMaintenanceModal record={dialog.record} onClose={closeDialog} />
      )}
      {CONFIRM_ACTIONS.includes(dialog?.action) && (
        <MaintenanceConfirmDialog action={dialog.action} record={dialog.record} onClose={closeDialog} onDone={handleConfirmed} />
      )}
    </section>
  );
}
