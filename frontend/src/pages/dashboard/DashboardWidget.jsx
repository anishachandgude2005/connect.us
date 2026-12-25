import { Link } from 'react-router';
import { ArrowRightIcon } from '../../components/Icons';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';

const SKELETON_ROWS = 4;

function WidgetSkeleton() {
  return (
    <ul className="card-list" aria-hidden="true">
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <li key={index} className="list-row">
          <span className="list-row-left">
            <Skeleton width={38} height={38} />
            <span className="list-row-text">
              <Skeleton width={180} />
              <Skeleton width={120} height={11} />
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * A dashboard card. Every widget reads the same dashboard query, and each shows its own loading,
 * error and empty state. `action`: { to, label } for the header link; `footer` shows below the list.
 */
export default function DashboardWidget({ title, subtitle, action, query, isEmpty, emptyState, footer, children }) {
  function renderBody() {
    if (query.isPending) return <WidgetSkeleton />;
    if (query.isError) {
      return (
        <ErrorState
          title={`Could not load ${title.toLowerCase()}`}
          error={query.error}
          onRetry={query.refetch}
          retrying={query.isFetching}
        />
      );
    }
    if (isEmpty) return <EmptyState {...emptyState} />;
    return (
      <>
        {children}
        {footer && <p className="card-footer-note">{footer}</p>}
      </>
    );
  }

  return (
    <section className="card dashboard-widget" aria-busy={query.isPending}>
      <div className="card-header">
        <div>
          <h3 className="card-title">{title}</h3>
          <p className="card-subtitle">{subtitle}</p>
        </div>
        {action && (
          <Link to={action.to} className="card-action-btn">
            <span>{action.label}</span>
            <ArrowRightIcon size={13} />
          </Link>
        )}
      </div>
      {renderBody()}
    </section>
  );
}
