import Badge from '../../components/ui/Badge';
import { ROLE_BADGE_VARIANT } from '../../constants/roles';
import { formatDate } from '../../utils/date';
import { getInitials } from '../../utils/format';
import MemberRowActions from './MemberRowActions';

function renderOptional(value) {
  return value || <span className="muted-text">—</span>;
}

/** `context`: { currentUserId, isAdmin, onEdit(member), onRemove(member) }. */
export const MEMBER_COLUMNS = [
  {
    key: 'member',
    header: 'Member',
    render: (member) => (
      <div className="member-cell">
        <span className="member-avatar" aria-hidden="true">
          {getInitials(member.full_name)}
        </span>
        <div>
          <div className="member-cell-name">{member.full_name}</div>
          <div className="member-cell-sub">{member.email}</div>
        </div>
      </div>
    ),
  },
  {
    key: 'role',
    header: 'Role',
    render: (member) => <Badge variant={ROLE_BADGE_VARIANT[member.role]}>{member.role}</Badge>,
  },
  { key: 'relation', header: 'Relation', render: (member) => renderOptional(member.relation) },
  { key: 'phone', header: 'Phone', render: (member) => renderOptional(member.phone) },
  { key: 'birthday', header: 'Birthday', render: (member) => formatDate(member.date_of_birth) },
  {
    key: 'actions',
    header: <span className="visually-hidden">Actions</span>,
    className: 'cell-actions',
    render: (member, context) => <MemberRowActions member={member} context={context} />,
  },
];
