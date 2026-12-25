import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from '../../components/Icons';
import Button from '../../components/ui/Button';
import IconButton from '../../components/ui/IconButton';
import { formatMonth } from '../../utils/date';

/** The month card's heading: which month, and the way to the others. */
export default function CalendarToolbar({ month, onPrevious, onNext, onToday }) {
  return (
    <div className="calendar-card-head">
      <div className="calendar-card-heading">
        <span className="calendar-card-icon" aria-hidden="true">
          <CalendarIcon size={20} />
        </span>
        <div>
          <h3 id="calendar-month-title" className="calendar-month-title">
            {formatMonth(month)}
          </h3>
          <p className="calendar-card-subtitle">Stay on top of your family’s schedule</p>
        </div>
      </div>
      <div className="calendar-nav">
        <IconButton icon={ChevronLeftIcon} label="Previous month" size="large" onClick={onPrevious} />
        <Button variant="soft" className="calendar-nav-today" onClick={onToday}>
          Today
        </Button>
        <IconButton icon={ChevronRightIcon} label="Next month" size="large" onClick={onNext} />
      </div>
    </div>
  );
}
