import { Link } from 'react-router';
import { applianceDetailPath } from '../../constants/routes';

/** Everyone can open an appliance; only admins change appliances (`context.isAdmin`). */
export default function ApplianceRowActions({ appliance, context }) {
  const { isAdmin, onEdit, onDelete } = context;

  return (
    <span className="table-actions">
      <Link to={applianceDetailPath(appliance.id)} className="btn-secondary" aria-label={`View ${appliance.name}`}>
        View
      </Link>
      {isAdmin && (
        <>
          <button type="button" className="btn-secondary" onClick={() => onEdit(appliance)} aria-label={`Edit ${appliance.name}`}>
            Edit
          </button>
          <button
            type="button"
            className="btn-danger-soft"
            onClick={() => onDelete(appliance)}
            aria-label={`Delete ${appliance.name}`}
          >
            Delete
          </button>
        </>
      )}
    </span>
  );
}
