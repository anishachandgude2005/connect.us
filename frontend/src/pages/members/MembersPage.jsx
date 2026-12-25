import { useState } from 'react';
import '../../styles/Modules.css';
import { UsersIcon } from '../../components/Icons';
import Card from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DataTable from '../../components/ui/DataTable';
import ErrorState from '../../components/ui/ErrorState';
import FilterPills from '../../components/ui/FilterPills';
import ListEmptyState from '../../components/ui/ListEmptyState';
import Pagination from '../../components/ui/Pagination';
import PanelHeader from '../../components/ui/PanelHeader';
import SearchInput from '../../components/ui/SearchInput';
import { ROLE_OPTIONS } from '../../constants/roles';
import { DEFAULT_PAGE_SIZE } from '../../constants/ui';
import { useFamilyMembers, useRemoveFamilyMember } from '../../hooks/useFamily';
import { useListParams } from '../../hooks/useListParams';
import { useSession } from '../../hooks/useSession';
import { isFamilyAdmin } from '../../utils/session';
import EditMemberModal from './EditMemberModal';
import FamilyOverview from './FamilyOverview';
import { MEMBER_COLUMNS } from './memberColumns';

const ROLE_FILTER_OPTIONS = [{ value: '', label: 'All' }, ...ROLE_OPTIONS.map((role) => ({ value: role, label: role }))];

const EMPTY_MESSAGES = {
  empty: { title: 'No family members yet', description: 'Share your invitation code to bring your family in.' },
  noMatches: { title: 'No members match', description: 'Try a different name, email, phone or role.' },
};

export default function MembersPage() {
  const { user } = useSession();
  const isAdmin = isFamilyAdmin(user);
  const { page, search, filters, setPage, setSearch, setFilter } = useListParams(['role']);
  const membersQuery = useFamilyMembers({ page, search, role: filters.role });
  const removeMember = useRemoveFamilyMember();
  const [editingMember, setEditingMember] = useState(null);
  const [removingMember, setRemovingMember] = useState(null);

  const members = membersQuery.data?.members ?? [];
  const tableContext = { currentUserId: user?.id, isAdmin, onEdit: setEditingMember, onRemove: setRemovingMember };

  function closeRemoveDialog() {
    setRemovingMember(null);
    removeMember.reset();
  }

  function handleConfirmRemove() {
    removeMember.mutate(removingMember.id, {
      onSuccess: () => {
        closeRemoveDialog();
        // Removing the only row of a later page would otherwise leave an empty page behind.
        if (members.length === 1 && page > 1) setPage(page - 1);
      },
    });
  }

  return (
    <div className="module-page">
      <FamilyOverview isAdmin={isAdmin} />

      <Card className="table-panel">
        <PanelHeader icon={UsersIcon} title="Members" subtitle="Search by name, email, phone or relation.">
          <SearchInput value={search} onSearch={setSearch} placeholder="Search members" label="Search members" />
        </PanelHeader>
        <div className="table-toolbar table-toolbar--filters">
          <FilterPills
            label="Filter by role"
            options={ROLE_FILTER_OPTIONS}
            value={filters.role}
            onChange={(role) => setFilter('role', role)}
          />
        </div>

        {membersQuery.isError ? (
          <ErrorState
            title="Could not load members"
            error={membersQuery.error}
            onRetry={membersQuery.refetch}
            retrying={membersQuery.isFetching}
          />
        ) : (
          <>
            <DataTable
              caption="Family members"
              columns={MEMBER_COLUMNS}
              rows={members}
              context={tableContext}
              isLoading={membersQuery.isPending}
              isRefreshing={membersQuery.isPlaceholderData}
              skeletonRows={DEFAULT_PAGE_SIZE}
              emptyState={
                <ListEmptyState
                  page={page}
                  hasFilters={Boolean(search || filters.role)}
                  onFirstPage={() => setPage(1)}
                  {...EMPTY_MESSAGES}
                />
              }
            />
            <Pagination
              pagination={membersQuery.data?.pagination}
              onPageChange={setPage}
              disabled={membersQuery.isPlaceholderData}
            />
          </>
        )}
      </Card>

      {editingMember && <EditMemberModal member={editingMember} onClose={() => setEditingMember(null)} />}
      {removingMember && (
        <ConfirmDialog
          title="Remove family member"
          message={`Remove ${removingMember.full_name} from your family? Their account stays, and anything they added remains in the family's history.`}
          confirmLabel="Remove member"
          onConfirm={handleConfirmRemove}
          onCancel={closeRemoveDialog}
          loading={removeMember.isPending}
          error={removeMember.error?.message}
        />
      )}
    </div>
  );
}
