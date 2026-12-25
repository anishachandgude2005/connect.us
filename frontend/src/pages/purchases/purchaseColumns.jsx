import { ShoppingBagIcon } from '../../components/Icons';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import IconTile from '../../components/ui/IconTile';
import RecordCell from '../../components/ui/RecordCell';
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
      <RecordCell
        media={<IconTile icon={ShoppingBagIcon} tone={PURCHASE_STATUS_BADGE_VARIANT[purchase.status]} />}
      >
        <ProductName purchase={purchase} className="cell-title" />
        {purchase.notes && (
          <div className="cell-subtitle cell-subtitle--truncate" title={purchase.notes}>
            {purchase.notes}
          </div>
        )}
      </RecordCell>
    ),
  },
  {
    key: 'requested',
    header: 'Requested by',
    render: (purchase) => (
      <div className="member-cell">
        <Avatar name={purchase.requested_by_name} size="small" />
        <div>
          <div className="member-cell-name">{purchase.requested_by_name}</div>
          <div className="cell-subtitle">{formatTimestamp(purchase.created_at)}</div>
        </div>
      </div>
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
