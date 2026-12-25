import Badge from '../../components/ui/Badge';
import { PRIORITY_BADGE_VARIANT } from '../../constants/priority';
import { PURCHASE_STATUS_BADGE_VARIANT } from '../../constants/purchases';
import { formatTimestamp } from '../../utils/date';
import { formatCurrency } from '../../utils/format';
import ProductName from './ProductName';
import PurchaseRowActions from './PurchaseRowActions';

/** `context`: { isAdmin, onAction(action, purchase) }. */
export const PURCHASE_COLUMNS = [
  {
    key: 'item',
    header: 'Item',
    render: (purchase) => (
      <>
        <ProductName purchase={purchase} className="cell-title" />
        {purchase.notes && (
          <div className="cell-subtitle cell-subtitle--truncate" title={purchase.notes}>
            {purchase.notes}
          </div>
        )}
      </>
    ),
  },
  {
    key: 'requested',
    header: 'Requested by',
    render: (purchase) => (
      <>
        <div>{purchase.requested_by_name}</div>
        <div className="cell-subtitle">{formatTimestamp(purchase.created_at)}</div>
      </>
    ),
  },
  {
    key: 'priority',
    header: 'Priority',
    render: (purchase) => <Badge variant={PRIORITY_BADGE_VARIANT[purchase.priority]}>{purchase.priority}</Badge>,
  },
  {
    key: 'price',
    header: 'Estimate',
    className: 'cell-number',
    render: (purchase) => formatCurrency(purchase.estimated_price),
  },
  {
    key: 'status',
    header: 'Status',
    render: (purchase) => (
      <>
        <Badge variant={PURCHASE_STATUS_BADGE_VARIANT[purchase.status]}>{purchase.status}</Badge>
        {purchase.handled_by_name && (
          <div className="cell-subtitle">
            by {purchase.handled_by_name} · {formatTimestamp(purchase.handled_at)}
          </div>
        )}
      </>
    ),
  },
  {
    key: 'actions',
    header: <span className="visually-hidden">Actions</span>,
    className: 'cell-actions',
    render: (purchase, context) => <PurchaseRowActions purchase={purchase} context={context} />,
  },
];
