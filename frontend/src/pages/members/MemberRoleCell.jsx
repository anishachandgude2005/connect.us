import Badge from '../../components/ui/Badge';
import { ACCOUNT_STATUS_BADGE } from '../../constants/members';
import { ROLE_BADGE_VARIANT } from '../../constants/roles';

/** The member's role, with "Invite sent" beside it until they set up their account. */
export default function MemberRoleCell({ member }) {
  const statusBadge = ACCOUNT_STATUS_BADGE[member.account_status];
  return (
    <span className="member-role-cell">
      <Badge variant={ROLE_BADGE_VARIANT[member.role]}>{member.role}</Badge>
      {statusBadge && <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>}
    </span>
  );
}
