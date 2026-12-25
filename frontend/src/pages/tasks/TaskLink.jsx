import { Link } from 'react-router';
import { applianceDetailPath, ROUTES } from '../../constants/routes';
import { TASK_LINK_TYPE } from '../../constants/tasks';
import { SEARCH_PARAM } from '../../hooks/useListParams';

// Documents have no page of their own, so a renewal links to the documents list searched for it.
const LINK_BY_TYPE = {
  [TASK_LINK_TYPE.document]: {
    label: 'Document',
    path: (record) => `${ROUTES.documents}?${new URLSearchParams({ [SEARCH_PARAM]: record.name })}`,
  },
  [TASK_LINK_TYPE.maintenance]: {
    label: 'Maintenance for',
    path: (record) => applianceDetailPath(record.appliance_id),
  },
};

/** The document or maintenance visit an automatic task keeps in step with; nothing for other tasks. */
export default function TaskLink({ record }) {
  const link = record ? LINK_BY_TYPE[record.type] : null;
  if (!link) return null;

  return (
    <div className="cell-subtitle">
      {link.label}{' '}
      <Link to={link.path(record)} className="cell-link cell-link--underline">
        {record.name}
      </Link>
    </div>
  );
}
