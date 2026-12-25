import { ArrowUpRightIcon } from '../../components/Icons';

/** Everyone can open a document's link; `can_manage` (from the API) decides who may change it. */
export default function DocumentRowActions({ document, context }) {
  const { onEdit, onDelete } = context;

  return (
    <span className="table-actions">
      {document.cloud_link && (
        <a
          href={document.cloud_link}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary"
          aria-label={`Open ${document.title} (opens in a new tab)`}
        >
          Open <ArrowUpRightIcon size={14} />
        </a>
      )}
      {document.can_manage && (
        <>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onEdit(document)}
            aria-label={`Edit ${document.title}`}
          >
            Edit
          </button>
          <button
            type="button"
            className="btn-danger-soft"
            onClick={() => onDelete(document)}
            aria-label={`Delete ${document.title}`}
          >
            Delete
          </button>
        </>
      )}
    </span>
  );
}
