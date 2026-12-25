import { classNames } from '../../utils/classNames';
import Skeleton from './Skeleton';

function cellLabel(column) {
  return typeof column.header === 'string' ? column.header : undefined;
}

/**
 * `columns`: [{ key, header, render(row, context), className }] defined at module scope by the page.
 * `context` carries per-render values (current user, handlers) so column definitions stay static.
 * `isRefreshing` dims the previous page while the next one loads instead of flashing a skeleton.
 * On narrow screens each row becomes a card; a text `header` labels its cell there (see ui.css).
 */
export default function DataTable({
  columns,
  rows,
  rowKey = 'id',
  context,
  isLoading = false,
  isRefreshing = false,
  skeletonRows,
  emptyState,
  caption,
}) {
  const showEmpty = !isLoading && rows.length === 0;

  return (
    <div className={classNames('data-table-wrap', isRefreshing && 'data-table-wrap--refreshing')}>
      <table className="data-table" aria-busy={isLoading || isRefreshing}>
        {caption && <caption className="visually-hidden">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={column.className}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {isLoading &&
            Array.from({ length: skeletonRows }, (_, index) => (
              <tr key={`skeleton-${index}`}>
                {columns.map((column) => (
                  <td key={column.key} className={column.className} data-label={cellLabel(column)}>
                    <Skeleton width="70%" />
                  </td>
                ))}
              </tr>
            ))}
          {!isLoading &&
            rows.map((row) => (
              <tr key={row[rowKey]}>
                {columns.map((column) => (
                  <td key={column.key} className={column.className} data-label={cellLabel(column)}>
                    {column.render(row, context)}
                  </td>
                ))}
              </tr>
            ))}
          {showEmpty && (
            <tr>
              <td colSpan={columns.length} className="data-table-empty">
                {emptyState}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
