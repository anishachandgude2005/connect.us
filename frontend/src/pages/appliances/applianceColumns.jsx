import { Link } from 'react-router';
import { WrenchIcon } from '../../components/Icons';
import IconTile from '../../components/ui/IconTile';
import RecordCell from '../../components/ui/RecordCell';
import { AMC_STATUS_LABEL, WARRANTY_STATUS_LABEL } from '../../constants/appliances';
import { applianceDetailPath } from '../../constants/routes';
import { renderCover, renderNextMaintenance } from './applianceCells';
import ApplianceRowActions from './ApplianceRowActions';

/** `context`: { isAdmin, onEdit(appliance), onDelete(appliance) }. */
export const APPLIANCE_COLUMNS = [
  {
    key: 'appliance',
    header: 'Appliance',
    render: (appliance) => (
      <RecordCell media={<IconTile icon={WrenchIcon} />}>
        <Link to={applianceDetailPath(appliance.id)} className="cell-title cell-link">
          {appliance.name}
        </Link>
        <div className="cell-subtitle">
          {[appliance.brand_model, appliance.serial_number && `S/N ${appliance.serial_number}`].filter(Boolean).join(' · ')}
        </div>
      </RecordCell>
    ),
  },
  {
    key: 'warranty',
    header: 'Warranty',
    render: (appliance) => renderCover(appliance.warranty_status, appliance.warranty_end_date, WARRANTY_STATUS_LABEL),
  },
  {
    key: 'amc',
    header: 'AMC',
    render: (appliance) => renderCover(appliance.amc_status, appliance.amc_end_date, AMC_STATUS_LABEL),
  },
  { key: 'next', header: 'Next maintenance', render: renderNextMaintenance },
  {
    key: 'actions',
    header: <span className="visually-hidden">Actions</span>,
    className: 'cell-actions',
    render: (appliance, context) => <ApplianceRowActions appliance={appliance} context={context} />,
  },
];
