import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import '../../styles/Modules.css';
import { ChevronLeftIcon, WrenchIcon } from '../../components/Icons';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import ModuleBanner from '../../components/ui/ModuleBanner';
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
      <ModuleBanner icon={WrenchIcon} isLoading />
      <Card>
        <div className="detail-grid detail-grid--overview">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index}>
              <Skeleton width={80} height={11} />
              <Skeleton width={120} height={14} className="skeleton-gap" />
            </div>
          ))}
        </div>
      </Card>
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
            <Button as={Link} to={ROUTES.appliances} variant="outlined" color="neutral">
              Back to appliances
            </Button>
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
