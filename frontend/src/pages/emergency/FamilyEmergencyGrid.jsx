import { UsersIcon } from '../../components/Icons';
import Card from '../../components/ui/Card';
import ErrorState from '../../components/ui/ErrorState';
import FilterPills from '../../components/ui/FilterPills';
import ListEmptyState from '../../components/ui/ListEmptyState';
import Pagination from '../../components/ui/Pagination';
import PanelHeader from '../../components/ui/PanelHeader';
import SearchInput from '../../components/ui/SearchInput';
import Skeleton from '../../components/ui/Skeleton';
import { EMERGENCY_PAGE_SIZE, EMERGENCY_STATUS_FILTER_OPTIONS } from '../../constants/emergency';
import { useEmergencyProfiles } from '../../hooks/useEmergency';
import { useListParams } from '../../hooks/useListParams';
import { classNames } from '../../utils/classNames';
import EmergencyMemberCard from './EmergencyMemberCard';

const EMPTY_MESSAGES = {
  empty: { title: 'No family members yet', description: 'Emergency cards appear here as people join your family.' },
  noMatches: { title: 'Nobody matches', description: 'Try a different name, relation or blood group.' },
};

function CardSkeleton() {
  return (
    <div className="item-card" aria-hidden="true">
      <div className="item-card-head">
        <div>
          <Skeleton width={140} height={16} />
          <Skeleton width={80} height={12} className="skeleton-gap" />
        </div>
        <Skeleton width={44} height={30} />
      </div>
      <Skeleton width="100%" height={90} />
    </div>
  );
}

export default function FamilyEmergencyGrid({ currentUserId }) {
  const { page, search, filters, setPage, setSearch, setFilter } = useListParams(['status']);
  const profilesQuery = useEmergencyProfiles({ page, search, status: filters.status });
  const profiles = profilesQuery.data?.profiles ?? [];

  function renderGrid() {
    if (profilesQuery.isPending) {
      return (
        <div className="cards-grid-3" aria-busy="true">
          {Array.from({ length: EMERGENCY_PAGE_SIZE }, (_, index) => (
            <CardSkeleton key={index} />
          ))}
        </div>
      );
    }
    if (!profiles.length) {
      return (
        <ListEmptyState
          page={page}
          hasFilters={Boolean(search || filters.status)}
          onFirstPage={() => setPage(1)}
          {...EMPTY_MESSAGES}
        />
      );
    }
    return (
      <div className={classNames('cards-grid-3', profilesQuery.isPlaceholderData && 'is-refreshing')}>
        {profiles.map((member) => (
          <EmergencyMemberCard key={member.user_id} member={member} isCurrentUser={member.user_id === currentUserId} />
        ))}
      </div>
    );
  }

  return (
    <Card className="table-panel">
      <PanelHeader
        icon={UsersIcon}
        title="Family emergency cards"
        subtitle="Everyone in the family can see these. Tap a number to call."
      >
        <SearchInput
          value={search}
          onSearch={setSearch}
          placeholder="Name, relation or blood group"
          label="Search emergency cards"
        />
      </PanelHeader>
      <div className="table-toolbar table-toolbar--filters">
        <FilterPills
          label="Filter by emergency info"
          options={EMERGENCY_STATUS_FILTER_OPTIONS}
          value={filters.status}
          onChange={(status) => setFilter('status', status)}
        />
      </div>

      {profilesQuery.isError ? (
        <ErrorState
          title="Could not load emergency cards"
          error={profilesQuery.error}
          onRetry={profilesQuery.refetch}
          retrying={profilesQuery.isFetching}
        />
      ) : (
        <>
          {renderGrid()}
          <Pagination
            pagination={profilesQuery.data?.pagination}
            onPageChange={setPage}
            disabled={profilesQuery.isPlaceholderData}
          />
        </>
      )}
    </Card>
  );
}
