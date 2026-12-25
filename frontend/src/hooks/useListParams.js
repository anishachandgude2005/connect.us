import { useSearchParams } from 'react-router';

const PAGE_PARAM = 'page';
const SEARCH_PARAM = 'search';

function readPage(searchParams) {
  const page = Number(searchParams.get(PAGE_PARAM));
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/**
 * Page, search and filters for a list, kept in the URL so a filtered view survives a refresh
 * and can be shared. Changing the search or a filter returns to page 1.
 */
export function useListParams(filterNames = []) {
  const [searchParams, setSearchParams] = useSearchParams();

  function updateParams(changes, { keepPage = false, replace = false } = {}) {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        Object.entries(changes).forEach(([name, value]) => {
          if (value) next.set(name, String(value));
          else next.delete(name);
        });
        if (!keepPage) next.delete(PAGE_PARAM);
        return next;
      },
      { replace }
    );
  }

  const filters = Object.fromEntries(filterNames.map((name) => [name, searchParams.get(name) || '']));

  return {
    page: readPage(searchParams),
    search: searchParams.get(SEARCH_PARAM) || '',
    filters,
    setPage: (page) => updateParams({ [PAGE_PARAM]: page > 1 ? page : '' }, { keepPage: true }),
    setSearch: (search) => updateParams({ [SEARCH_PARAM]: search.trim() }, { replace: true }),
    setFilter: (name, value) => updateParams({ [name]: value }),
    // Several at once, in one history entry (or none, with replace).
    setFilters: (changes, { replace = false } = {}) => updateParams(changes, { replace }),
  };
}
