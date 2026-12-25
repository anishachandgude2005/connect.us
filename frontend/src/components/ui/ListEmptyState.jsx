import Button from './Button';
import EmptyState from './EmptyState';

/**
 * Empty result of a paginated, filterable list: a page past the end, a search or filter with
 * no matches, or a list with nothing in it yet.
 */
export default function ListEmptyState({ page, hasFilters, onFirstPage, empty, noMatches }) {
  if (page > 1) {
    return (
      <EmptyState
        title="This page is empty"
        action={<Button variant="outlined" color="neutral" onClick={onFirstPage}>Go to first page</Button>}
      />
    );
  }
  const { title, description } = hasFilters ? noMatches : empty;
  return <EmptyState title={title} description={description} />;
}
