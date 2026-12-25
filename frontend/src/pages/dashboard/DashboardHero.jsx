import { Link } from 'react-router';
import { CalendarIcon } from '../../components/Icons';
import { CalendarIllustration } from '../../components/Illustrations';
import Skeleton from '../../components/ui/Skeleton';
import { ROUTES } from '../../constants/routes';
import { GREETING_SUBTITLE } from '../../constants/ui';
import { formatLongDate, todayInputValue } from '../../utils/date';
import { formatGreeting, pluralize } from '../../utils/format';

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

export default function DashboardHero({ user, agenda, isLoading }) {
  const today = new Date();
  return (
    <section className="hero-banner" aria-labelledby="dashboard-greeting">
      <div className="hero-content">
        <p className="hero-date">
          <CalendarIcon size={15} />
          <span>{formatLongDate(todayInputValue())}</span>
        </p>
        <h1 id="dashboard-greeting" className="hero-title">
          {formatGreeting(user?.full_name)}
          <span className="hero-wave" aria-hidden="true">
            👋
          </span>
        </h1>
        <p className="hero-subtitle">{GREETING_SUBTITLE}</p>
      </div>

      <div className="hero-aside">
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
        <CalendarIllustration className="hero-illustration" />
      </div>
    </section>
  );
}
