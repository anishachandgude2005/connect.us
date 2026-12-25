import { CalendarIcon } from '../../components/Icons';
import { CalendarIllustration } from '../../components/Illustrations';
import Button from '../../components/ui/Button';
import ModuleBanner from '../../components/ui/ModuleBanner';

/** The page banner; admins add events from it. */
export default function CalendarHeader({ isAdmin, onAddEvent }) {
  return (
    <ModuleBanner
      icon={CalendarIcon}
      eyebrow="CALENDAR"
      title="Family calendar"
      description={
        isAdmin
          ? 'Birthdays, functions and festivals, alongside every due date, renewal and service visit.'
          : 'Family events, your tasks, and every renewal and service visit. An admin adds events.'
      }
      actions={isAdmin && <Button onClick={onAddEvent}>New event</Button>}
      illustration={CalendarIllustration}
    />
  );
}
