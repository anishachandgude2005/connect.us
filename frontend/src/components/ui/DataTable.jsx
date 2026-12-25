import Skeleton from './Skeleton';

/**
 * `columns`: [{ key, header, render(row, context), className }] defined at module scope by the page.
 * `context` carries per-render values (current user, handlers) so column definitions stay static.
 * `isRefreshing` dims the previous page while the next one loads instead of flashing a skeleton.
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
    <div className={`data-table-wrap ${isRefreshing ? 'data-table-wrap--refreshing' : ''}`.trim()}>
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
                  <td key={column.key} className={column.className}>
                    <Skeleton width="70%" />
                  </td>
                ))}
              </tr>
            ))}
          {!isLoading &&
            rows.map((row) => (
              <tr key={row[rowKey]}>
                {columns.map((column) => (
                  <td key={column.key} className={column.className}>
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
