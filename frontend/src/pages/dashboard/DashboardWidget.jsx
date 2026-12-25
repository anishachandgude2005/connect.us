import { useId } from 'react';
import { Link } from 'react-router';
import { ArrowRightIcon, ChevronDownIcon } from '../../components/Icons';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import { classNames } from '../../utils/classNames';

const SKELETON_ROWS = 4;

const WIDGET_VARIANT_CLASS = {
  primary: 'dashboard-widget',
  secondary: 'dashboard-widget dashboard-widget--secondary',
};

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

/** A link (`to`) to the full page, or a button (`onClick`) that shows more of the widget in place. */
function WidgetAction({ action }) {
  if (action.to) {
    return (
      <Link to={action.to} className="card-action-btn">
        <span>{action.label}</span>
        <ArrowRightIcon size={13} />
      </Link>
    );
  }
  return (
    <button type="button" className="card-action-btn" onClick={action.onClick} aria-expanded={action.expanded}>
      <span>{action.label}</span>
      <ChevronDownIcon className={classNames('card-action-chevron', action.expanded && 'card-action-chevron--up')} size={13} />
    </button>
  );
}

/**
 * A dashboard card. Every widget reads the same dashboard query, and each shows its own loading,
 * error and empty state. `icon` heads the card; `variant` 'secondary' makes it quieter.
 * `action`: { to, label } or { onClick, label, expanded }; `footer` shows below the list.
 */
export default function DashboardWidget({
  title,
  subtitle,
  icon: Icon,
  variant = 'primary',
  action,
  query,
  isEmpty,
  emptyState,
  footer,
  children,
}) {
  const titleId = useId();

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
    <Card className={WIDGET_VARIANT_CLASS[variant]} aria-labelledby={titleId} aria-busy={query.isPending}>
      <div className="card-header">
        <div className="card-heading">
          {Icon && (
            <span className="widget-icon" aria-hidden="true">
              <Icon size={20} />
            </span>
          )}
          <div>
            <h2 id={titleId} className="card-title">
              {title}
            </h2>
            <p className="card-subtitle">{subtitle}</p>
          </div>
        </div>
        {action && <WidgetAction action={action} />}
      </div>
      {renderBody()}
    </Card>
  );
}
