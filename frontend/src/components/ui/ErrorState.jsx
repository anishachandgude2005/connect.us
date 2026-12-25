import Button from './Button';
import EmptyState from './EmptyState';

export default function ErrorState({ title = 'Something went wrong', error, onRetry, retrying = false }) {
  return (
    <EmptyState
      title={title}
      description={error?.message || 'Please try again.'}
      action={
        onRetry && (
          <Button variant="outlined" color="neutral" onClick={() => onRetry()} loading={retrying}>
            Try again
          </Button>
        )
      }
    />
  );
}
