import { useState } from 'react';
import { PencilIcon, PlusIcon, ShieldCheckIcon, UsersIcon } from '../../components/Icons';
import { FamilyIllustration } from '../../components/Illustrations';
import Button from '../../components/ui/Button';
import ErrorState from '../../components/ui/ErrorState';
import ModuleBanner from '../../components/ui/ModuleBanner';
import StatCards from '../../components/ui/StatCards';
import { ROLES } from '../../constants/roles';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { useFamilyOverview } from '../../hooks/useFamily';
import EditFamilyModal from './EditFamilyModal';

const OVERVIEW_CARDS = [
  { key: 'members', label: 'Total members', icon: UsersIcon },
  { key: 'admins', label: 'Family admins', icon: ShieldCheckIcon, tone: 'info' },
];

function OverviewSkeleton() {
  return (
    <>
      <ModuleBanner icon={UsersIcon} illustration={FamilyIllustration} isLoading />
      <StatCards cards={OVERVIEW_CARDS} isLoading />
    </>
  );
}

/** `onAddMember` opens the add-member form; the button shows to admins only. */
export default function FamilyOverview({ isAdmin, onAddMember }) {
  const overview = useFamilyOverview();
  const { copied, copy } = useCopyToClipboard();
  const [isEditing, setIsEditing] = useState(false);

  if (overview.isPending) return <OverviewSkeleton />;
  if (overview.isError) {
    return <ErrorState error={overview.error} onRetry={overview.refetch} retrying={overview.isFetching} />;
  }

  const { family, members } = overview.data;
  const counts = { members: members.length, admins: members.filter((member) => member.role === ROLES.admin).length };
  const details = [family.description, family.city].filter(Boolean).join(' · ');

  return (
    <>
      <ModuleBanner
        icon={UsersIcon}
        eyebrow="FAMILY DIRECTORY"
        title={family.name}
        description={details || 'Everyone in your family workspace. Members keep their own details up to date.'}
        actions={
          isAdmin && (
            <>
              {family.invite_code && (
                <button
                  type="button"
                  className="invite-code-pill invite-code-copy"
                  onClick={() => copy(family.invite_code)}
                  title="Copy invitation code"
                >
                  <span>{family.invite_code}</span>
                  <span className="invite-code-copy-label">{copied ? 'Copied!' : 'Copy code'}</span>
                </button>
              )}
              <Button variant="outlined" color="neutral" startIcon={PencilIcon} onClick={() => setIsEditing(true)}>
                Edit family info
              </Button>
              <Button startIcon={PlusIcon} onClick={onAddMember}>
                Add member
              </Button>
            </>
          )
        }
        illustration={FamilyIllustration}
      />

      <StatCards cards={OVERVIEW_CARDS} values={counts} />

      {isEditing && <EditFamilyModal family={family} onClose={() => setIsEditing(false)} />}
    </>
  );
}
