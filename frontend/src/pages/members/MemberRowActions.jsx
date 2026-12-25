import { Link } from 'react-router';
import { PencilIcon, TrashIcon } from '../../components/Icons';
import Button from '../../components/ui/Button';
import IconButton from '../../components/ui/IconButton';
import { ACCOUNT_STATUS } from '../../constants/members';
import { ROUTES } from '../../constants/routes';

/** Members edit themselves on their profile page; admins manage everyone else. */
export default function MemberRowActions({ member, context }) {
  const { currentUserId, isAdmin, resendingMemberId, onEdit, onRemove, onResendInvite } = context;

  if (member.id === currentUserId) {
    return (
      <Button as={Link} to={ROUTES.profile} variant="outlined" color="neutral">
        Edit my profile
      </Button>
    );
  }
  if (!isAdmin) return null;

  return (
    <span className="table-actions">
      {member.account_status === ACCOUNT_STATUS.invited && (
        <Button
          variant="soft"
          size="small"
          loading={resendingMemberId === member.id}
          onClick={() => onResendInvite(member)}
        >
          Resend invite
        </Button>
      )}
      <IconButton icon={PencilIcon} label={`Edit ${member.full_name}`} onClick={() => onEdit(member)} />
      <IconButton icon={TrashIcon} label={`Remove ${member.full_name}`} color="danger" onClick={() => onRemove(member)} />
    </span>
  );
}
