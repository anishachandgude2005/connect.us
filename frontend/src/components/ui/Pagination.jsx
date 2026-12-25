import { classNames } from '../../utils/classNames';
import { ChevronLeftIcon, ChevronRightIcon } from '../Icons';
import { PAGE_GAP, getPageItems, getRangeLabel } from '../../utils/pagination';
import Select from './Select';

/** `onPageSizeChange` (with `pageSizeOptions`) adds a rows-per-page choice; lists without it keep a fixed size. */
export default function Pagination({ pagination, onPageChange, disabled = false, pageSizeOptions, onPageSizeChange }) {
  if (!pagination?.total) return null;

  const { page, page_size: pageSize, total_pages: totalPages } = pagination;

  return (
    <nav className="pagination" aria-label="Pagination">
      <span className="pagination-range">{getRangeLabel(pagination)}</span>
      {onPageSizeChange && (
        <label className="pagination-size">
          Rows per page
          <Select
            size="small"
            fullWidth={false}
            className="pagination-size-select"
            options={pageSizeOptions}
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            disabled={disabled}
          />
        </label>
      )}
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
                className={classNames('pagination-button', item === page && 'pagination-button--active')}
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
