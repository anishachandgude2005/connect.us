import { useState } from 'react';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import { ROLES } from '../../constants/roles';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { useFamilyOverview } from '../../hooks/useFamily';
import EditFamilyModal from './EditFamilyModal';

function OverviewSkeleton() {
  return (
    <>
      <section className="module-banner" aria-busy="true">
        <div>
          <Skeleton width={180} height={11} />
          <Skeleton width={260} height={26} className="skeleton-gap" />
          <Skeleton width={360} height={13} className="skeleton-gap" />
        </div>
      </section>
      <div className="module-stats module-stats--two">
        {[0, 1].map((index) => (
          <div key={index} className="module-stat-card">
            <Skeleton width={100} height={12} />
            <Skeleton width={40} height={24} className="skeleton-gap" />
          </div>
        ))}
      </div>
    </>
  );
}

export default function FamilyOverview({ isAdmin }) {
  const overview = useFamilyOverview();
  const { copied, copy } = useCopyToClipboard();
  const [isEditing, setIsEditing] = useState(false);

  if (overview.isPending) return <OverviewSkeleton />;
  if (overview.isError) {
    return <ErrorState error={overview.error} onRetry={overview.refetch} retrying={overview.isFetching} />;
  }

  const { family, members } = overview.data;
  const adminCount = members.filter((member) => member.role === ROLES.admin).length;
  const details = [family.description, family.city].filter(Boolean).join(' · ');

  return (
    <>
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">FAMILY DIRECTORY</div>
          <h2 className="module-banner-title">{family.name}</h2>
          <p className="module-banner-sub">
            {details || 'Everyone in your family workspace. Members keep their own details up to date.'}
          </p>
        </div>

        {isAdmin && (
          <div className="module-banner-actions">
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
            <button type="button" className="btn-secondary" onClick={() => setIsEditing(true)}>
              Edit family info
            </button>
          </div>
        )}
      </section>

      <div className="module-stats module-stats--two">
        <div className="module-stat-card">
          <div className="module-stat-label">Total members</div>
          <div className="module-stat-value">{members.length}</div>
        </div>
        <div className="module-stat-card">
          <div className="module-stat-label">Family admins</div>
          <div className="module-stat-value">{adminCount}</div>
        </div>
      </div>

      {isEditing && <EditFamilyModal family={family} onClose={() => setIsEditing(false)} />}
    </>
  );
}
