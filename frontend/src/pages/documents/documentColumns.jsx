import { FileTextIcon } from '../../components/Icons';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import IconTile from '../../components/ui/IconTile';
import OptionalText from '../../components/ui/OptionalText';
import RecordCell from '../../components/ui/RecordCell';
import { EXPIRY_STATUS_LABEL } from '../../constants/documents';
import { EXPIRY_STATUS_BADGE_VARIANT } from '../../constants/expiry';
import { formatDate, formatRelativeDays } from '../../utils/date';
import DocumentRowActions from './DocumentRowActions';

function renderOwner(document) {
  if (!document.owner_name) return <OptionalText />;
  return (
    <div className="member-cell">
      <Avatar name={document.owner_name} size="small" />
      <span className="member-cell-name">{document.owner_name}</span>
    </div>
  );
}

function renderExpiry(document) {
  if (!document.expiry_date) return <span className="muted-text">No expiry</span>;
  return (
    <>
      <div>{formatDate(document.expiry_date)}</div>
      <div className="cell-subtitle">{formatRelativeDays(document.days_until_expiry)}</div>
    </>
  );
}

/** `context`: { onEdit(document), onDelete(document) }. */
export const DOCUMENT_COLUMNS = [
  {
    key: 'document',
    header: 'Document',
    render: (document) => (
      <RecordCell
        media={<IconTile icon={FileTextIcon} tone={EXPIRY_STATUS_BADGE_VARIANT[document.expiry_status]} />}
      >
        <div className="cell-title">{document.title}</div>
        <div className="cell-subtitle cell-subtitle--truncate" title={document.notes || undefined}>
          {[document.category, document.notes].filter(Boolean).join(' · ')}
        </div>
      </RecordCell>
    ),
  },
  { key: 'owner', header: 'Owner', render: renderOwner },
  { key: 'issued', header: 'Issued', render: (document) => formatDate(document.issue_date) },
  { key: 'expiry', header: 'Expires', render: renderExpiry },
  {
    key: 'status',
    header: 'Status',
    render: (document) => (
      <Badge variant={EXPIRY_STATUS_BADGE_VARIANT[document.expiry_status]}>
        {EXPIRY_STATUS_LABEL[document.expiry_status]}
      </Badge>
    ),
  },
  {
    key: 'actions',
    header: <span className="visually-hidden">Actions</span>,
    className: 'cell-actions',
    render: (document, context) => <DocumentRowActions document={document} context={context} />,
  },
];
