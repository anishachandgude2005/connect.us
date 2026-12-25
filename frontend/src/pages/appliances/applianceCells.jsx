import Badge from '../../components/ui/Badge';
import { EXPIRY_STATUS_BADGE_VARIANT } from '../../constants/expiry';
import { classNames } from '../../utils/classNames';
import { formatDate, formatRelativeDays } from '../../utils/date';

/** Shared by the appliance table and the appliance page so both read the same way. */
export function renderCover(status, endDate, labels) {
  return (
    <>
      <Badge variant={EXPIRY_STATUS_BADGE_VARIANT[status]}>{labels[status]}</Badge>
      {endDate && <div className="cell-subtitle">Until {formatDate(endDate)}</div>}
    </>
  );
}

export function renderNextMaintenance(appliance) {
  if (!appliance.next_maintenance_date) return <span className="muted-text">None scheduled</span>;
  const days = appliance.days_until_next_maintenance;
  const isOverdue = days < 0;
  return (
    <>
      <div>{formatDate(appliance.next_maintenance_date)}</div>
      <div className={classNames('cell-subtitle', isOverdue && 'cell-subtitle--danger')}>
        {isOverdue ? `Overdue · ${formatRelativeDays(days)}` : formatRelativeDays(days)}
      </div>
    </>
  );
}
