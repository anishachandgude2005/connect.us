import { WrenchIcon } from '../../components/Icons';
import Badge from '../../components/ui/Badge';
import IconTile from '../../components/ui/IconTile';
import OptionalText from '../../components/ui/OptionalText';
import RecordCell from '../../components/ui/RecordCell';
import { MAINTENANCE_STATUS, MAINTENANCE_STATUS_BADGE_VARIANT } from '../../constants/appliances';
import { formatDate } from '../../utils/date';
import { formatCurrency, toTelHref } from '../../utils/format';
import MaintenanceRowActions from './MaintenanceRowActions';

/** `context`: { isAdmin, onAction(action, record) }. */
export const MAINTENANCE_COLUMNS = [
  {
    key: 'type',
    header: 'Type',
    render: (record) => (
      <RecordCell
        media={<IconTile icon={WrenchIcon} tone={MAINTENANCE_STATUS_BADGE_VARIANT[record.display_status]} />}
      >
        <div className="cell-title">{record.maintenance_type}</div>
        {record.notes && (
          <div className="cell-subtitle cell-subtitle--truncate" title={record.notes}>
            {record.notes}
          </div>
        )}
      </RecordCell>
    ),
  },
  {
    key: 'date',
    header: 'Date',
    render: (record) => (
      <>
        <div>{formatDate(record.maintenance_date)}</div>
        {record.status === MAINTENANCE_STATUS.completed && (
          <div className="cell-subtitle">Done {formatDate(record.completion_date)}</div>
        )}
      </>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    render: (record) => (
      <Badge variant={MAINTENANCE_STATUS_BADGE_VARIANT[record.display_status]}>{record.display_status}</Badge>
    ),
  },
  {
    key: 'provider',
    header: 'Provider',
    render: (record) => (
      <>
        <OptionalText>{record.service_provider}</OptionalText>
        {record.contact_number && (
          <div className="cell-subtitle">
            <a href={toTelHref(record.contact_number)} className="cell-link">
              {record.contact_number}
            </a>
          </div>
        )}
      </>
    ),
  },
  { key: 'cost', header: 'Cost', className: 'cell-number', render: (record) => formatCurrency(record.cost) },
  {
    key: 'actions',
    header: <span className="visually-hidden">Actions</span>,
    className: 'cell-actions',
    render: (record, context) => <MaintenanceRowActions record={record} context={context} />,
  },
];
