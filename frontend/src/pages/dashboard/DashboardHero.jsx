import { Link } from 'react-router';
import { CalendarIcon } from '../../components/Icons';
import Skeleton from '../../components/ui/Skeleton';
import { ROUTES } from '../../constants/routes';
import { formatLongDate, todayInputValue } from '../../utils/date';
import { pluralize } from '../../utils/format';

const MONTH_FORMAT = { month: 'short' };

function AgendaSummary({ agenda, isLoading }) {
  if (isLoading) {
    return (
      <>
        <Skeleton width={120} height={16} />
        <Skeleton width={100} height={12} />
      </>
    );
  }
  // The counts are part of the dashboard response; on an error the widgets below explain it.
  if (!agenda) return <strong className="agenda-main">Open the calendar</strong>;
  return (
    <>
      <strong className="agenda-main">
        {agenda.events_today ? `${pluralize(agenda.events_today, 'event')} today` : 'No events today'}
      </strong>
      <span className="agenda-sub">
        {agenda.tasks_due_today ? `${pluralize(agenda.tasks_due_today, 'task')} due today` : 'No tasks due today'}
      </span>
    </>
  );
}

export default function DashboardHero({ agenda, isLoading }) {
  const today = new Date();
  return (
    <section className="hero-banner" aria-label="Today's summary">
      <div className="hero-rings" aria-hidden="true">
        <span className="hero-ring hero-ring--1" />
        <span className="hero-ring hero-ring--2" />
        <span className="hero-ring hero-ring--3" />
      </div>

      <div className="hero-content">
        <div className="hero-date">
          <CalendarIcon size={14} />
          <span>{formatLongDate(todayInputValue())}</span>
        </div>
        <h2 className="hero-title">Your family, in sync.</h2>
        <p className="hero-subtitle">See what&apos;s coming up and what needs your attention.</p>
      </div>

      <Link to={ROUTES.calendar} className="agenda-card" aria-busy={isLoading}>
        <span className="agenda-date-badge" aria-hidden="true">
          <span className="agenda-month">{today.toLocaleDateString('en-IN', MONTH_FORMAT)}</span>
          <span className="agenda-day">{today.getDate()}</span>
        </span>
        <span className="agenda-details">
          <span className="agenda-label">On the agenda</span>
          <AgendaSummary agenda={agenda} isLoading={isLoading} />
        </span>
      </Link>
    </section>
  );
}
