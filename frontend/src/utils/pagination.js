import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../constants/ui';

export const PAGE_GAP = 'gap';

/** Page numbers to show, e.g. [1, 'gap', 4, 5, 6, 'gap', 10]: first, last and the current page's neighbours. */
export function getPageItems(currentPage, totalPages) {
  const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  const visible = [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);

  return visible.flatMap((page, index) => {
    const previous = visible[index - 1];
    return previous && page - previous > 1 ? [PAGE_GAP, page] : [page];
  });
}

export function getRangeLabel({ page, page_size: pageSize, total }) {
  if (!total) return 'No results';
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return `Showing ${first}–${last} of ${total}`;
}

/** A page size from the URL, kept only if it is one of the offered choices. */
export function readPageSize(value) {
  const pageSize = Number(value);
  return PAGE_SIZE_OPTIONS.includes(pageSize) ? pageSize : DEFAULT_PAGE_SIZE;
}
