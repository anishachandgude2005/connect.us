import Avatar from '../../components/ui/Avatar';
import OptionalText from '../../components/ui/OptionalText';
import RecordCell from '../../components/ui/RecordCell';
import { formatDate } from '../../utils/date';
import MemberRoleCell from './MemberRoleCell';
import MemberRowActions from './MemberRowActions';

/** `context`: { currentUserId, isAdmin, resendingMemberId, onEdit(member), onRemove(member), onResendInvite(member) }. */
export const MEMBER_COLUMNS = [
  {
    key: 'member',
    header: 'Member',
    render: (member) => (
      <RecordCell media={<Avatar name={member.full_name} />}>
        <div className="member-cell-name">{member.full_name}</div>
        <div className="member-cell-sub">{member.email}</div>
      </RecordCell>
    ),
  },
  {
    key: 'role',
    header: 'Role',
    render: (member) => <MemberRoleCell member={member} />,
  },
  { key: 'relation', header: 'Relation', render: (member) => <OptionalText>{member.relation}</OptionalText> },
  { key: 'phone', header: 'Phone', render: (member) => <OptionalText>{member.phone}</OptionalText> },
  { key: 'birthday', header: 'Birthday', render: (member) => formatDate(member.date_of_birth) },
  {
    key: 'actions',
    header: <span className="visually-hidden">Actions</span>,
    className: 'cell-actions',
    render: (member, context) => <MemberRowActions member={member} context={context} />,
  },
];
