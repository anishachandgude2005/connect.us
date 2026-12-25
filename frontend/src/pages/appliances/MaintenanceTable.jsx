import { useState } from 'react';
import { ClockIcon, PlusIcon } from '../../components/Icons';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import ErrorState from '../../components/ui/ErrorState';
import FilterPills from '../../components/ui/FilterPills';
import FilterSelect from '../../components/ui/FilterSelect';
import ListEmptyState from '../../components/ui/ListEmptyState';
import Pagination from '../../components/ui/Pagination';
import PanelHeader from '../../components/ui/PanelHeader';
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

const TYPE_FILTER_OPTIONS = [
  { value: '', label: 'All types' },
  ...MAINTENANCE_TYPES.map((type) => ({ value: type, label: type })),
];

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
    <Card className="table-panel">
      <PanelHeader icon={ClockIcon} title="Maintenance history" subtitle="Services, repairs and inspections, newest first.">
        {isAdmin && (
          <Button startIcon={PlusIcon} onClick={() => setDialog({ action: MAINTENANCE_ACTION.add, record: null })}>
            Add maintenance
          </Button>
        )}
      </PanelHeader>
      <div className="table-toolbar table-toolbar--filters">
        <FilterPills
          label="Filter by status"
          options={MAINTENANCE_STATUS_FILTER_OPTIONS}
          value={filters[MAINTENANCE_FILTERS.status]}
          onChange={(status) => setFilter(MAINTENANCE_FILTERS.status, status)}
        />
        <FilterSelect
          label="Filter by type"
          options={TYPE_FILTER_OPTIONS}
          value={filters[MAINTENANCE_FILTERS.maintenanceType]}
          onChange={(type) => setFilter(MAINTENANCE_FILTERS.maintenanceType, type)}
        />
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
    </Card>
  );
}
