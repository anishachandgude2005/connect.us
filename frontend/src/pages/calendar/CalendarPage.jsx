import { useState } from 'react';
import '../../styles/Modules.css';
import '../../styles/Calendar.css';
import { ChevronLeftIcon, ChevronRightIcon } from '../../components/Icons';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ErrorState from '../../components/ui/ErrorState';
import { CALENDAR_PARAMS } from '../../constants/calendar';
import { useCalendar, useDeleteEvent } from '../../hooks/useCalendar';
import { useListParams } from '../../hooks/useListParams';
import { useSession } from '../../hooks/useSession';
import {
  countItemsByType,
  groupItemsByDate,
  isInMonth,
  monthRange,
  parseDayParam,
  parseHiddenTypes,
  parseMonth,
  shiftMonth,
  toggleHiddenType,
  toMonthParam,
} from '../../utils/calendar';
import { formatMonth, parseDateOnly, todayInputValue } from '../../utils/date';
import { isFamilyAdmin } from '../../utils/session';
import CalendarLegend from './CalendarLegend';
import DayAgenda from './DayAgenda';
import EventFormModal from './EventFormModal';
import MonthGrid from './MonthGrid';

const EVENT_ACTION = { add: 'add', edit: 'edit', delete: 'delete' };
const FORM_ACTIONS = [EVENT_ACTION.add, EVENT_ACTION.edit];

export default function CalendarPage() {
  const { user } = useSession();
  // The month, the picked day and the hidden types live in the URL, so back and forward step through
  // months and a link (a reminder, the dashboard) can open one day.
  const { filters, setFilter, setFilters } = useListParams(Object.values(CALENDAR_PARAMS));
  const selectedDay = parseDayParam(filters[CALENDAR_PARAMS.day]);
  const month = parseMonth(filters[CALENDAR_PARAMS.month], parseDateOnly(selectedDay) ?? new Date());
  const range = monthRange(month);
  const calendarQuery = useCalendar(range);
  const deleteEvent = useDeleteEvent();
  // null: closed; { action, event, date }: the dialog for that action (event is null when adding).
  const [dialog, setDialog] = useState(null);

  const isAdmin = isFamilyAdmin(user);
  const todayKey = todayInputValue();
  const hiddenTypes = parseHiddenTypes(filters[CALENDAR_PARAMS.hiddenTypes]);
  const items = calendarQuery.data?.items ?? [];
  const itemsByDate = groupItemsByDate(items.filter((item) => !hiddenTypes.includes(item.type)));
  // A day picked in another month gives way to today, or to the 1st when today is elsewhere too.
  const activeDay = [selectedDay, todayKey].find((day) => isInMonth(day, month)) ?? range.from;

  const agendaContext = {
    isAdmin,
    onEditEvent: (event) => setDialog({ action: EVENT_ACTION.edit, event }),
    onDeleteEvent: (event) => setDialog({ action: EVENT_ACTION.delete, event }),
  };

  function showMonth(offset) {
    setFilter(CALENDAR_PARAMS.month, toMonthParam(shiftMonth(month, offset)));
  }

  // Picking a day replaces the history entry, so back still steps through months, not clicks.
  function selectDay(day) {
    setFilters({ [CALENDAR_PARAMS.day]: day }, { replace: true });
  }

  function showToday() {
    setFilters({ [CALENDAR_PARAMS.month]: '', [CALENDAR_PARAMS.day]: '' });
  }

  function closeDialog() {
    setDialog(null);
    deleteEvent.reset();
  }

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">CALENDAR</div>
          <h2 className="module-banner-title">Family calendar</h2>
          <p className="module-banner-sub">
            {isAdmin
              ? 'Birthdays, functions and festivals, alongside every due date, renewal and service visit.'
              : 'Family events, your tasks, and every renewal and service visit. An admin adds events.'}
          </p>
        </div>
        {isAdmin && (
          <div className="module-banner-actions">
            <Button onClick={() => setDialog({ action: EVENT_ACTION.add, event: null, date: activeDay })}>
              New event
            </Button>
          </div>
        )}
      </section>

      <CalendarLegend
        counts={countItemsByType(items)}
        hiddenTypes={hiddenTypes}
        isLoading={calendarQuery.isPending}
        onToggle={(type) => setFilter(CALENDAR_PARAMS.hiddenTypes, toggleHiddenType(hiddenTypes, type))}
      />

      {calendarQuery.isError ? (
        <section className="card">
          <ErrorState
            title="Could not load the calendar"
            error={calendarQuery.error}
            onRetry={calendarQuery.refetch}
            retrying={calendarQuery.isFetching}
          />
        </section>
      ) : (
        <div className="calendar-layout">
          <section className="card" aria-labelledby="calendar-month-title">
            <div className="calendar-header">
              <h3 id="calendar-month-title" className="calendar-month-title">
                {formatMonth(month)}
              </h3>
              <div className="calendar-nav">
                <Button variant="secondary" onClick={() => showMonth(-1)} aria-label="Previous month">
                  <ChevronLeftIcon />
                </Button>
                <Button variant="secondary" onClick={showToday}>
                  Today
                </Button>
                <Button variant="secondary" onClick={() => showMonth(1)} aria-label="Next month">
                  <ChevronRightIcon />
                </Button>
              </div>
            </div>
            <MonthGrid
              month={month}
              itemsByDate={itemsByDate}
              todayKey={todayKey}
              selectedDay={activeDay}
              onSelectDay={selectDay}
              isLoading={calendarQuery.isPending}
              isRefreshing={calendarQuery.isPlaceholderData}
            />
          </section>
          <DayAgenda
            day={activeDay}
            items={itemsByDate[activeDay] ?? []}
            isLoading={calendarQuery.isPending}
            hasHiddenTypes={hiddenTypes.length > 0}
            context={agendaContext}
          />
        </div>
      )}

      {FORM_ACTIONS.includes(dialog?.action) && (
        <EventFormModal event={dialog.event} defaultDate={dialog.date} onClose={closeDialog} />
      )}
      {dialog?.action === EVENT_ACTION.delete && (
        <ConfirmDialog
          title="Delete event"
          message={
            dialog.event.is_recurring_yearly
              ? `Delete "${dialog.event.title}"? It goes from every year, not just this one.`
              : `Delete "${dialog.event.title}"? This cannot be undone.`
          }
          confirmLabel="Delete event"
          onConfirm={() => deleteEvent.mutate(dialog.event.id, { onSuccess: closeDialog })}
          onCancel={closeDialog}
          loading={deleteEvent.isPending}
          error={deleteEvent.error?.message}
        />
      )}
    </div>
  );
}
