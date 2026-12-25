import { useState } from 'react';
import '../../styles/Modules.css';
import '../../styles/Calendar.css';
import Card from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ErrorState from '../../components/ui/ErrorState';
import { useCalendar, useDeleteEvent } from '../../hooks/useCalendar';
import { useCalendarView } from '../../hooks/useCalendarView';
import { useSession } from '../../hooks/useSession';
import { countItemsByType, groupItemsByDate, isInMonth, monthGridRange } from '../../utils/calendar';
import { isFamilyAdmin } from '../../utils/session';
import CalendarFilters from './CalendarFilters';
import CalendarGrid from './CalendarGrid';
import CalendarHeader from './CalendarHeader';
import CalendarToolbar from './CalendarToolbar';
import EventDetailsDrawer from './EventDetailsDrawer';
import EventFormModal from './EventFormModal';
import TodayAgenda from './TodayAgenda';
import UpcomingEvents from './UpcomingEvents';

const EVENT_ACTION = { add: 'add', edit: 'edit', delete: 'delete' };
const FORM_ACTIONS = [EVENT_ACTION.add, EVENT_ACTION.edit];

export default function CalendarPage() {
  const { user } = useSession();
  const view = useCalendarView();
  const calendarQuery = useCalendar(monthGridRange(view.month));
  const deleteEvent = useDeleteEvent();
  // null: closed; { action, event, date }: the dialog for that action (event is null when adding).
  const [dialog, setDialog] = useState(null);
  // The calendar item whose details drawer is open, or null.
  const [openItem, setOpenItem] = useState(null);

  const isAdmin = isFamilyAdmin(user);
  const items = calendarQuery.data?.items ?? [];
  const itemsByDate = groupItemsByDate(items.filter((item) => !view.hiddenTypes.includes(item.type)));
  // The grid shows a few days of the months either side; the counts are for this month alone.
  const counts = countItemsByType(items.filter((item) => isInMonth(item.date, view.month)));

  function addEvent(date = view.activeDay) {
    setDialog({ action: EVENT_ACTION.add, event: null, date });
  }

  // The drawer closes first, so the form or the confirmation is the only thing open.
  function openEventAction(action, event) {
    setOpenItem(null);
    setDialog({ action, event });
  }

  function closeDialog() {
    setDialog(null);
    deleteEvent.reset();
  }

  return (
    <div className="module-page">
      <CalendarHeader isAdmin={isAdmin} onAddEvent={() => addEvent()} />

      <CalendarFilters
        counts={counts}
        hiddenTypes={view.hiddenTypes}
        isLoading={calendarQuery.isPending}
        onToggle={view.toggleType}
        onShowAll={view.showAllTypes}
      />

      {calendarQuery.isError ? (
        <Card>
          <ErrorState
            title="Could not load the calendar"
            error={calendarQuery.error}
            onRetry={calendarQuery.refetch}
            retrying={calendarQuery.isFetching}
          />
        </Card>
      ) : (
        <div className="calendar-layout">
          <Card className="calendar-month-card" aria-labelledby="calendar-month-title">
            <CalendarToolbar
              month={view.month}
              onPrevious={() => view.showMonth(-1)}
              onNext={() => view.showMonth(1)}
              onToday={view.showToday}
            />
            <CalendarGrid
              month={view.month}
              itemsByDate={itemsByDate}
              todayKey={view.todayKey}
              selectedDay={view.activeDay}
              onSelectDay={view.selectDay}
              onOpenItem={setOpenItem}
              isLoading={calendarQuery.isPending}
              isRefreshing={calendarQuery.isPlaceholderData}
            />
          </Card>
          <div className="calendar-side">
            <TodayAgenda
              day={view.activeDay}
              items={itemsByDate[view.activeDay] ?? []}
              isLoading={calendarQuery.isPending}
              hasHiddenTypes={view.hiddenTypes.length > 0}
              canAddEvents={isAdmin}
              onOpenItem={setOpenItem}
              onAddEvent={addEvent}
            />
            <UpcomingEvents hiddenTypes={view.hiddenTypes} onOpenItem={setOpenItem} />
          </div>
        </div>
      )}

      {openItem && (
        <EventDetailsDrawer
          item={openItem}
          canEditEvents={isAdmin}
          onClose={() => setOpenItem(null)}
          onEditEvent={(event) => openEventAction(EVENT_ACTION.edit, event)}
          onDeleteEvent={(event) => openEventAction(EVENT_ACTION.delete, event)}
        />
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
