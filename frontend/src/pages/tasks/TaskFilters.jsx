import OwnerSelect from '../../components/OwnerSelect';
import FilterPills from '../../components/ui/FilterPills';
import FilterSelect from '../../components/ui/FilterSelect';
import { PRIORITIES } from '../../constants/priority';
import { TASK_FILTERS, TASK_ORIGIN_OPTIONS, TASK_SORT_OPTIONS, TASK_STATUS_FILTER_OPTIONS } from '../../constants/tasks';

const PRIORITY_FILTER_OPTIONS = [
  { value: '', label: 'Any priority' },
  ...PRIORITIES.map((priority) => ({ value: priority, label: priority })),
];

/** Status pills, then priority, assignee (admins only), source and sort. `onChange(name, value)`. */
export default function TaskFilters({ filters, onChange, isAdmin }) {
  return (
    <div className="table-toolbar table-toolbar--filters">
      <FilterPills
        label="Filter by status"
        options={TASK_STATUS_FILTER_OPTIONS}
        value={filters[TASK_FILTERS.status]}
        onChange={(status) => onChange(TASK_FILTERS.status, status)}
      />
      <div className="table-toolbar">
        <FilterSelect
          label="Filter by priority"
          options={PRIORITY_FILTER_OPTIONS}
          value={filters[TASK_FILTERS.priority]}
          onChange={(priority) => onChange(TASK_FILTERS.priority, priority)}
        />
        {isAdmin && (
          <OwnerSelect
            size="small"
            fullWidth={false}
            className="filter-select"
            aria-label="Filter by assignee"
            value={filters[TASK_FILTERS.assignedTo]}
            onChange={(event) => onChange(TASK_FILTERS.assignedTo, event.target.value)}
            emptyLabel="Anyone"
          />
        )}
        <FilterSelect
          label="Filter by source"
          options={TASK_ORIGIN_OPTIONS}
          value={filters[TASK_FILTERS.origin]}
          onChange={(origin) => onChange(TASK_FILTERS.origin, origin)}
        />
        <FilterSelect
          label="Sort tasks"
          options={TASK_SORT_OPTIONS}
          value={filters[TASK_FILTERS.sort]}
          onChange={(sort) => onChange(TASK_FILTERS.sort, sort)}
        />
      </div>
    </div>
  );
}
