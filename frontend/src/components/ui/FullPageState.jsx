import Button from './Button';

/** Shown before the app shell exists: while the session loads, or when it cannot be loaded. */
export default function FullPageState({ message, error, onRetry, retrying = false }) {
  return (
    <div className="full-page-state" role={error ? 'alert' : 'status'}>
      {!error && <span className="spinner spinner--large" aria-hidden="true" />}
      <p>{error ? error.message || 'We could not load your account.' : message}</p>
      {error && onRetry && (
        <Button variant="outlined" color="neutral" onClick={() => onRetry()} loading={retrying}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function AppLoadingState() {
  return <FullPageState message="Loading Connect.us…" />;
}
