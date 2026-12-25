import { Link } from 'react-router';
import { ROUTES } from '../../constants/routes';

/** Members edit themselves on their profile page; admins manage everyone else. */
export default function MemberRowActions({ member, context }) {
  const { currentUserId, isAdmin, onEdit, onRemove } = context;

  if (member.id === currentUserId) {
    return (
      <Link to={ROUTES.profile} className="btn-secondary">
        Edit my profile
      </Link>
    );
  }
  if (!isAdmin) return null;

  return (
    <span className="table-actions">
      <button type="button" className="btn-secondary" onClick={() => onEdit(member)}>
        Edit
      </button>
      <button type="button" className="btn-danger-soft" onClick={() => onRemove(member)}>
        Remove
      </button>
    </span>
  );
}
