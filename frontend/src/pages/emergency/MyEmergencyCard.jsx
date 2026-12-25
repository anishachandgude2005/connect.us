import { useState } from 'react';
import { HeartIcon, PencilIcon, PlusIcon } from '../../components/Icons';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import ErrorState from '../../components/ui/ErrorState';
import PanelHeader from '../../components/ui/PanelHeader';
import Skeleton from '../../components/ui/Skeleton';
import { useMyEmergencyProfile } from '../../hooks/useEmergency';
import { formatTimestamp } from '../../utils/date';
import MedicalDetails from './MedicalDetails';
import MedicalInfoModal from './MedicalInfoModal';
import MyContacts from './MyContacts';

function MyEmergencySkeleton() {
  return (
    <Card className="emergency-mine" aria-busy="true">
      <Skeleton width={180} height={16} />
      <Skeleton width={320} height={12} className="skeleton-gap" />
      <Skeleton width="100%" height={60} className="skeleton-gap" />
    </Card>
  );
}

export default function MyEmergencyCard() {
  const myProfile = useMyEmergencyProfile();
  const [isEditing, setIsEditing] = useState(false);

  if (myProfile.isPending) return <MyEmergencySkeleton />;
  if (myProfile.isError) {
    return (
      <ErrorState
        title="Could not load your emergency info"
        error={myProfile.error}
        onRetry={myProfile.refetch}
        retrying={myProfile.isFetching}
      />
    );
  }

  const { profile } = myProfile.data;

  return (
    <Card className="emergency-mine">
      <PanelHeader
        icon={HeartIcon}
        title="My emergency info"
        subtitle={
          profile.has_profile
            ? `Last updated ${formatTimestamp(profile.updated_at)}. Your family can see this.`
            : 'Not added yet. Your family sees what you add here when they need it.'
        }
      >
        {profile.has_profile && <span className="blood-badge">{profile.blood_group}</span>}
        <Button
          variant={profile.has_profile ? 'outlined' : 'contained'}
          color={profile.has_profile ? 'neutral' : 'primary'}
          startIcon={profile.has_profile ? PencilIcon : PlusIcon}
          onClick={() => setIsEditing(true)}
        >
          {profile.has_profile ? 'Edit medical info' : 'Add medical info'}
        </Button>
      </PanelHeader>

      {profile.has_profile && <MedicalDetails profile={profile} />}
      <MyContacts contacts={profile.contacts} canAdd={profile.has_profile} />

      {isEditing && <MedicalInfoModal profile={profile} onClose={() => setIsEditing(false)} />}
    </Card>
  );
}
