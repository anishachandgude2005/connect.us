import { ChevronLeftIcon, ChevronRightIcon } from '../Icons';
import { PAGE_GAP, getPageItems, getRangeLabel } from '../../utils/pagination';

export default function Pagination({ pagination, onPageChange, disabled = false }) {
  if (!pagination?.total) return null;

  const { page, total_pages: totalPages } = pagination;

  return (
    <nav className="pagination" aria-label="Pagination">
      <span className="pagination-range">{getRangeLabel(pagination)}</span>
      {totalPages > 1 && (
        <div className="pagination-pages">
          <button
            type="button"
            className="pagination-button"
            onClick={() => onPageChange(page - 1)}
            disabled={disabled || page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeftIcon size={14} />
          </button>
          {getPageItems(page, totalPages).map((item, index) =>
            item === PAGE_GAP ? (
              <span key={`gap-${index}`} className="pagination-gap" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                className={`pagination-button ${item === page ? 'pagination-button--active' : ''}`.trim()}
                onClick={() => onPageChange(item)}
                disabled={disabled}
                aria-current={item === page ? 'page' : undefined}
              >
                {item}
              </button>
            )
          )}
          <button
            type="button"
            className="pagination-button"
            onClick={() => onPageChange(page + 1)}
            disabled={disabled || page >= totalPages}
            aria-label="Next page"
          >
            <ChevronRightIcon size={14} />
          </button>
        </div>
      )}
    </nav>
  );
}
