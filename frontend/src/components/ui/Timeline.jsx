import '../../styles/Timeline.css';
import { classNames } from '../../utils/classNames';
import { daysFromToday, parseDateOnly } from '../../utils/date';

const WEEKDAY_FORMAT = { weekday: 'short' };

export function Timeline({ children }) {
  return <ol className="timeline">{children}</ol>;
}

/** One dated entry: date pill, rail and dot, `children` (its title and details), then `aside` ("In 3 days"). Today's is filled in. */
export function TimelineItem({ date, aside, children }) {
  const day = parseDateOnly(date);
  const isToday = daysFromToday(date) === 0;
  return (
    <li className={classNames('timeline-item', isToday && 'timeline-item--today')}>
      <span className="date-pill" aria-hidden="true">
        <span className="date-pill-day">{day?.getDate()}</span>
        <span className="date-pill-weekday">{day?.toLocaleDateString('en-IN', WEEKDAY_FORMAT)}</span>
      </span>
      <span className="timeline-rail" aria-hidden="true">
        <span className="timeline-dot" />
      </span>
      <span className="timeline-body">{children}</span>
      {aside && <span className="timeline-when">{aside}</span>}
    </li>
  );
}
