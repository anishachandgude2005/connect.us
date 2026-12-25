import { Link } from 'react-router';
import { EyeIcon, PencilIcon, TrashIcon } from '../../components/Icons';
import IconButton from '../../components/ui/IconButton';
import { applianceDetailPath } from '../../constants/routes';

/** Everyone can open an appliance; only admins change appliances (`context.isAdmin`). */
export default function ApplianceRowActions({ appliance, context }) {
  const { isAdmin, onEdit, onDelete } = context;
  const viewLabel = `View ${appliance.name}`;

  return (
    <span className="table-actions">
      <IconButton as={Link} to={applianceDetailPath(appliance.id)} icon={EyeIcon} label={viewLabel} />
      {isAdmin && (
        <>
          <IconButton icon={PencilIcon} label={`Edit ${appliance.name}`} onClick={() => onEdit(appliance)} />
          <IconButton
            icon={TrashIcon}
            label={`Delete ${appliance.name}`}
            color="danger"
            onClick={() => onDelete(appliance)}
          />
        </>
      )}
    </span>
  );
}
