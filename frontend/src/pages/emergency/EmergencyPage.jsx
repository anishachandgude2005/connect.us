import '../../styles/Modules.css';
import { ShieldPlusIcon } from '../../components/Icons';
import { EmergencyIllustration } from '../../components/Illustrations';
import ModuleBanner from '../../components/ui/ModuleBanner';
import { useSession } from '../../hooks/useSession';
import FamilyEmergencyGrid from './FamilyEmergencyGrid';
import MyEmergencyCard from './MyEmergencyCard';

export default function EmergencyPage() {
  const { user } = useSession();

  return (
    <div className="module-page">
      <ModuleBanner
        icon={ShieldPlusIcon}
        eyebrow="IN CASE OF EMERGENCY"
        title="Emergency profiles"
        description="Blood groups, allergies, medications and who to call, for everyone in your family. Each person keeps their own details up to date."
        illustration={EmergencyIllustration}
      />

      <MyEmergencyCard />
      <FamilyEmergencyGrid currentUserId={user?.id} />
    </div>
  );
}
