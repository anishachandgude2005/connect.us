import Button from '../../components/ui/Button';
import { AMC_STATUS_LABEL, WARRANTY_STATUS_LABEL } from '../../constants/appliances';
import { formatDate } from '../../utils/date';
import { renderCover, renderNextMaintenance } from './applianceCells';

function DetailItem({ label, children }) {
  return (
    <div>
      <div className="detail-label">{label}</div>
      <div className="detail-value">{children}</div>
    </div>
  );
}

export default function ApplianceOverview({ appliance, isAdmin, onEdit, onDelete }) {
  const identity = [appliance.brand_model, appliance.serial_number && `S/N ${appliance.serial_number}`].filter(Boolean);

  return (
    <>
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">APPLIANCE</div>
          <h2 className="module-banner-title">{appliance.name}</h2>
          <p className="module-banner-sub">{identity.join(' · ') || 'No brand or serial number recorded.'}</p>
        </div>
        {isAdmin && (
          <div className="module-banner-actions">
            <Button variant="secondary" onClick={onEdit}>
              Edit
            </Button>
            <Button variant="danger" onClick={onDelete}>
              Delete
            </Button>
          </div>
        )}
      </section>

      <section className="card">
        <div className="detail-grid detail-grid--overview">
          <DetailItem label="Purchased">{formatDate(appliance.purchase_date, 'Not recorded')}</DetailItem>
          <DetailItem label="Warranty">
            {renderCover(appliance.warranty_status, appliance.warranty_end_date, WARRANTY_STATUS_LABEL)}
          </DetailItem>
          <DetailItem label="AMC">
            {renderCover(appliance.amc_status, appliance.amc_end_date, AMC_STATUS_LABEL)}
            {appliance.amc_start_date && <div className="cell-subtitle">From {formatDate(appliance.amc_start_date)}</div>}
          </DetailItem>
          <DetailItem label="Next maintenance">{renderNextMaintenance(appliance)}</DetailItem>
          <DetailItem label="Added by">{appliance.created_by_name || '—'}</DetailItem>
          <DetailItem label="Notes">{appliance.notes || <span className="muted-text">—</span>}</DetailItem>
        </div>
      </section>
    </>
  );
}
