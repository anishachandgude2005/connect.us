import { ArrowUpRightIcon, PencilIcon, TrashIcon } from '../../components/Icons';
import IconButton from '../../components/ui/IconButton';

/** Everyone can open a document's link; `can_manage` (from the API) decides who may change it. */
export default function DocumentRowActions({ document, context }) {
  const { onEdit, onDelete } = context;
  const openLabel = `Open ${document.title} (opens in a new tab)`;

  return (
    <span className="table-actions">
      {document.cloud_link && (
        <IconButton
          as="a"
          href={document.cloud_link}
          target="_blank"
          rel="noopener noreferrer"
          icon={ArrowUpRightIcon}
          label={openLabel}
        />
      )}
      {document.can_manage && (
        <>
          <IconButton icon={PencilIcon} label={`Edit ${document.title}`} onClick={() => onEdit(document)} />
          <IconButton
            icon={TrashIcon}
            label={`Delete ${document.title}`}
            color="danger"
            onClick={() => onDelete(document)}
          />
        </>
      )}
    </span>
  );
}
