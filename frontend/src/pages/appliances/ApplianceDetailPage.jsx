import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import '../../styles/Modules.css';
import { ChevronLeftIcon } from '../../components/Icons';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import { ROUTES } from '../../constants/routes';
import { useAppliance } from '../../hooks/useAppliances';
import { useSession } from '../../hooks/useSession';
import { isFamilyAdmin } from '../../utils/session';
import ApplianceFormModal from './ApplianceFormModal';
import ApplianceOverview from './ApplianceOverview';
import DeleteApplianceDialog from './DeleteApplianceDialog';
import MaintenanceTable from './MaintenanceTable';

const NOT_FOUND_STATUS = 404;

function BackLink() {
  return (
    <Link to={ROUTES.appliances} className="back-link">
      <ChevronLeftIcon size={14} /> All appliances
    </Link>
  );
}

function OverviewSkeleton() {
  return (
    <>
      <section className="module-banner" aria-busy="true">
        <div>
          <Skeleton width={90} height={11} />
          <Skeleton width={260} height={26} className="skeleton-gap" />
          <Skeleton width={200} height={13} className="skeleton-gap" />
        </div>
      </section>
      <section className="card">
        <div className="detail-grid detail-grid--overview">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index}>
              <Skeleton width={80} height={11} />
              <Skeleton width={120} height={14} className="skeleton-gap" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export default function ApplianceDetailPage() {
  const { applianceId } = useParams();
  const navigate = useNavigate();
  const { user } = useSession();
  const applianceQuery = useAppliance(applianceId);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const appliance = applianceQuery.data?.appliance;
  const isAdmin = isFamilyAdmin(user);

  function renderOverview() {
    if (applianceQuery.isPending) return <OverviewSkeleton />;
    if (applianceQuery.error?.status === NOT_FOUND_STATUS) {
      return (
        <EmptyState
          title="Appliance not found"
          description="It may have been deleted, or it belongs to another family."
          action={
            <Link to={ROUTES.appliances} className="btn-secondary">
              Back to appliances
            </Link>
          }
        />
      );
    }
    if (applianceQuery.isError) {
      return (
        <ErrorState
          title="Could not load this appliance"
          error={applianceQuery.error}
          onRetry={applianceQuery.refetch}
          retrying={applianceQuery.isFetching}
        />
      );
    }
    return (
      <ApplianceOverview
        appliance={appliance}
        isAdmin={isAdmin}
        onEdit={() => setIsEditing(true)}
        onDelete={() => setIsDeleting(true)}
      />
    );
  }

  return (
    <div className="module-page">
      <BackLink />
      {renderOverview()}
      {appliance && <MaintenanceTable applianceId={appliance.id} isAdmin={isAdmin} />}

      {isEditing && <ApplianceFormModal appliance={appliance} onClose={() => setIsEditing(false)} />}
      {isDeleting && (
        <DeleteApplianceDialog
          appliance={appliance}
          onClose={() => setIsDeleting(false)}
          onDeleted={() => navigate(ROUTES.appliances, { replace: true })}
        />
      )}
    </div>
  );
}
