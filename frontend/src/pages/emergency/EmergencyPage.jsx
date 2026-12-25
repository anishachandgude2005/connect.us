import '../../styles/Modules.css';
import { useSession } from '../../hooks/useSession';
import FamilyEmergencyGrid from './FamilyEmergencyGrid';
import MyEmergencyCard from './MyEmergencyCard';

export default function EmergencyPage() {
  const { user } = useSession();

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">IN CASE OF EMERGENCY</div>
          <h2 className="module-banner-title">Emergency profiles</h2>
          <p className="module-banner-sub">
            Blood groups, allergies, medications and who to call, for everyone in your family. Each person keeps their
            own details up to date.
          </p>
        </div>
      </section>

      <MyEmergencyCard />
      <FamilyEmergencyGrid currentUserId={user?.id} />
    </div>
  );
}
