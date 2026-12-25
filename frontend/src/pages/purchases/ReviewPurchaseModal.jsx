import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import FormActions from '../../components/ui/FormActions';
import Modal from '../../components/ui/Modal';
import OptionalText from '../../components/ui/OptionalText';
import { PRIORITY_BADGE_VARIANT } from '../../constants/priority';
import { PURCHASE_STATUS } from '../../constants/purchases';
import { useChangePurchaseStatus } from '../../hooks/usePurchases';
import { formatTimestamp } from '../../utils/date';
import { formatCurrency } from '../../utils/format';
import ProductName from './ProductName';

/** Admins approve or reject a pending request after seeing everything the requester sent. */
export default function ReviewPurchaseModal({ purchase, onClose }) {
  const changeStatus = useChangePurchaseStatus();
  const decidingStatus = changeStatus.isPending ? changeStatus.variables.status : null;

  function decide(status) {
    changeStatus.mutate({ id: purchase.id, status }, { onSuccess: onClose });
  }

  return (
    <Modal title="Review request" onClose={onClose} busy={changeStatus.isPending}>
      <div className="detail-grid detail-grid--review">
        <div className="detail-grid-span">
          <div className="detail-label">Item</div>
          <ProductName purchase={purchase} className="detail-value" />
        </div>
        <div>
          <div className="detail-label">Requested by</div>
          <div className="detail-value">{purchase.requested_by_name}</div>
          <div className="cell-subtitle">{formatTimestamp(purchase.created_at)}</div>
        </div>
        <div>
          <div className="detail-label">Estimated price</div>
          <div className="detail-value">{formatCurrency(purchase.estimated_price, 'Not given')}</div>
        </div>
        <div>
          <div className="detail-label">Priority</div>
          <Badge variant={PRIORITY_BADGE_VARIANT[purchase.priority]}>{purchase.priority}</Badge>
        </div>
        <div className="detail-grid-span">
          <div className="detail-label">Notes</div>
          <div className="detail-value detail-value--wrap">
            <OptionalText>{purchase.notes}</OptionalText>
          </div>
        </div>
      </div>

      <Alert>{changeStatus.error?.message}</Alert>

      <FormActions onCancel={onClose} cancelLabel="Not now" loading={changeStatus.isPending}>
        <Button
          variant="soft"
          color="danger"
          onClick={() => decide(PURCHASE_STATUS.rejected)}
          loading={decidingStatus === PURCHASE_STATUS.rejected}
          disabled={changeStatus.isPending}
        >
          Reject
        </Button>
        <Button
          onClick={() => decide(PURCHASE_STATUS.approved)}
          loading={decidingStatus === PURCHASE_STATUS.approved}
          disabled={changeStatus.isPending}
        >
          Approve
        </Button>
      </FormActions>
    </Modal>
  );
}
