import { useEffect, useState } from 'react';
import '../styles/Modules.css';
import '../styles/Calendar.css';
import { apiRequest } from '../api';
import { CalendarIcon } from '../components/Icons';

const EVENT_TYPES = [
  'Birthday',
  'Anniversary',
  'Family Function',
  'Festival',
  'Other',
];

const FILTER_TABS = ['All', ...EVENT_TYPES];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const EMPTY_EVENT = {
  title: '',
  event_type: 'Family Function',
  event_date: '',
  event_time: '',
  location: '',
  description: '',
  is_recurring_yearly: false,
};

const TYPE_BADGE_CLASS = {
  Birthday: 'status-badge--danger',
  Anniversary: 'status-badge--warning',
  'Family Function': 'status-badge--purple',
  Festival: 'status-badge--success',
  Other: 'status-badge--purple',
};

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function eventOccursOnDate(event, year, monthIndex, day) {
  if (!event.event_date) return false;
  const [yStr, mStr, dStr] = event.event_date.split('-');
  const origYear = Number(yStr);
  const origMonth = Number(mStr) - 1;
  const origDay = Number(dStr);

  if (event.is_recurring_yearly) {
    const targetDay =
      origMonth === 1 && origDay === 29 && !isLeapYear(year) ? 28 : origDay;
    return origMonth === monthIndex && targetDay === day;
  }
  return origYear === year && origMonth === monthIndex && origDay === day;
}

function eventDateInMonth(event, year, monthIndex) {
  if (!event.event_date) return null;
  const [yStr, mStr, dStr] = event.event_date.split('-');
  const origYear = Number(yStr);
  const origMonth = Number(mStr) - 1;
  const origDay = Number(dStr);

  if (event.is_recurring_yearly) {
    if (origMonth !== monthIndex) return null;
    const day =
      origMonth === 1 && origDay === 29 && !isLeapYear(year) ? 28 : origDay;
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  if (origYear !== year || origMonth !== monthIndex) return null;
  return event.event_date;
}

function dateKey(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export default function CalendarPage({ searchQuery = '', user }) {
  const isAdmin = user?.role === 'Family admin';
  const [events, setEvents] = useState([]);
  const [activeType, setActiveType] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(
    dateKey(today.getFullYear(), today.getMonth(), today.getDate())
  );

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_EVENT);
  const [saving, setSaving] = useState(false);

  async function loadEvents() {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/events');
      setEvents(res.events || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    apiRequest('/events')
      .then((res) => {
        if (active) setEvents(res.events || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function prevMonth() {
    const previousMonth = new Date(viewYear, viewMonth - 1, 1);
    setViewYear(previousMonth.getFullYear());
    setViewMonth(previousMonth.getMonth());
    setSelectedDate(
      dateKey(previousMonth.getFullYear(), previousMonth.getMonth(), 1)
    );
  }

  function nextMonth() {
    const followingMonth = new Date(viewYear, viewMonth + 1, 1);
    setViewYear(followingMonth.getFullYear());
    setViewMonth(followingMonth.getMonth());
    setSelectedDate(
      dateKey(followingMonth.getFullYear(), followingMonth.getMonth(), 1)
    );
  }

  function goToday() {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDate(
      dateKey(today.getFullYear(), today.getMonth(), today.getDate())
    );
  }

  function openCreateModal() {
    setEditingId(null);
    setForm({ ...EMPTY_EVENT, event_date: selectedDate });
    setShowModal(true);
  }

  function openEditModal(ev) {
    setEditingId(ev.id);
    setForm({
      title: ev.title || '',
      event_type: ev.event_type || 'Other',
      event_date: ev.event_date || '',
      event_time: ev.event_time || '',
      location: ev.location || '',
      description: ev.description || '',
      is_recurring_yearly: Boolean(ev.is_recurring_yearly),
    });
    setShowModal(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (editingId) {
        await apiRequest(`/events/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiRequest('/events', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setShowModal(false);
      await loadEvents();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(eventId) {
    if (!window.confirm('Delete this event?')) return;
    setError('');
    try {
      await apiRequest(`/events/${eventId}`, { method: 'DELETE' });
      await loadEvents();
    } catch (err) {
      setError(err.message);
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const monthEvents = events.filter((ev) =>
    eventDateInMonth(ev, viewYear, viewMonth)
  );
  const filteredEvents = monthEvents
    .filter((ev) => {
      if (activeType !== 'All' && ev.event_type !== activeType) return false;
      if (normalizedQuery) {
        const haystack =
          `${ev.title} ${ev.event_type} ${ev.location || ''} ${ev.description || ''}`.toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    })
    .sort((a, b) =>
      eventDateInMonth(a, viewYear, viewMonth).localeCompare(
        eventDateInMonth(b, viewYear, viewMonth)
      )
    );

  const upcoming30Count = events.filter(
    (e) => !e.is_past && e.days_until <= 30
  ).length;
  const celebrationCount = events.filter(
    (e) => e.event_type === 'Birthday' || e.event_type === 'Anniversary'
  ).length;
  const functionCount = events.filter(
    (e) => e.event_type === 'Family Function'
  ).length;

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const calendarCells = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    calendarCells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push(d);
  }

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">FAMILY CALENDAR & EVENTS</div>
          <h2 className="module-banner-title">Family Calendar</h2>
          <p className="module-banner-sub">
            Keep track of birthdays, anniversaries, festivals, and family
            gatherings in one shared calendar.
          </p>
        </div>
        <div className="module-banner-actions">
          {isAdmin && (
            <button type="button" className="btn-dark" onClick={openCreateModal}>
              + Add Event
            </button>
          )}
        </div>
      </section>

      <div className="module-stats">
        <div className="module-stat-card">
          <span className="module-stat-label">Total Events</span>
          <span className="module-stat-value">{events.length}</span>
        </div>
        <div className="module-stat-card">
          <span className="module-stat-label">Upcoming (30 Days)</span>
          <span className="module-stat-value">{upcoming30Count}</span>
        </div>
        <div className="module-stat-card">
          <span className="module-stat-label">Birthdays &amp; Anniversaries</span>
          <span className="module-stat-value">{celebrationCount}</span>
        </div>
        <div className="module-stat-card">
          <span className="module-stat-label">Family Functions</span>
          <span className="module-stat-value">{functionCount}</span>
        </div>
      </div>

      {error && <div className="auth-error">{error}</div>}

      <div className="toolbar-row">
        <div
          className="filter-pills"
          role="tablist"
          aria-label="Event category filter"
        >
          {FILTER_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeType === tab}
              className={`filter-pill ${activeType === tab ? 'filter-pill--active' : ''}`}
              onClick={() => setActiveType(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="calendar-layout">
        {/* Monthly Calendar Grid */}
        <section className="card">
          <div className="calendar-header">
            <h3 className="calendar-month-title">{monthLabel}</h3>
            <div className="calendar-nav">
              <button
                type="button"
                className="btn-secondary"
                onClick={prevMonth}
              >
                Prev
              </button>
              <button type="button" className="btn-secondary" onClick={goToday}>
                Today
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={nextMonth}
              >
                Next
              </button>
            </div>
          </div>

          <div className="calendar-weekdays">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="calendar-weekday">
                {wd}
              </div>
            ))}
          </div>

          <div className="calendar-grid">
            {calendarCells.map((day, idx) => {
              if (!day) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="calendar-cell calendar-cell--empty"
                  />
                );
              }

              const dayEvents = filteredEvents.filter((ev) =>
                eventOccursOnDate(ev, viewYear, viewMonth, day)
              );
              const isToday =
                day === today.getDate() &&
                viewMonth === today.getMonth() &&
                viewYear === today.getFullYear();
              const cellDate = dateKey(viewYear, viewMonth, day);

              return (
                <button
                  type="button"
                  key={day}
                  className={`calendar-cell calendar-cell--date ${isToday ? 'calendar-cell--today' : ''} ${dayEvents.length > 0 ? 'calendar-cell--has-events' : ''} ${selectedDate === cellDate ? 'calendar-cell--selected' : ''}`}
                  title={dayEvents.map((e) => e.title).join(', ')}
                  aria-label={`${monthLabel} ${day}${dayEvents.length ? `, ${dayEvents.length} event${dayEvents.length === 1 ? '' : 's'}` : ''}`}
                  aria-pressed={selectedDate === cellDate}
                  onClick={() => setSelectedDate(cellDate)}
                >
                  <span className="calendar-day-num">{day}</span>
                  {dayEvents.length > 0 && (
                    <div className="calendar-dots">
                      {dayEvents.slice(0, 4).map((ev) => (
                        <span
                          key={ev.id}
                          className={`calendar-dot ${
                            ev.event_type === 'Birthday'
                              ? 'calendar-dot--birthday'
                              : ev.event_type === 'Anniversary'
                                ? 'calendar-dot--anniversary'
                                : ''
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Events List */}
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Events in {monthLabel}</h3>
              <p className="card-subtitle">
                Celebrations and functions scheduled in this month
              </p>
            </div>
          </div>

          {loading ? (
            <p className="empty-state">Loading events...</p>
          ) : filteredEvents.length === 0 ? (
            <div className="empty-state">
              <h3>No events found</h3>
              <p>
              No events match this month and filters. Click &ldquo;+ Add
              Event&rdquo; to schedule one.
              </p>
            </div>
          ) : (
            <div className="cards-grid-2" style={{ gridTemplateColumns: '1fr' }}>
              {filteredEvents.map((ev) => (
                <div key={ev.id} className="item-card">
                  <div className="item-card-head">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        minWidth: 0,
                      }}
                    >
                      <span className="activity-icon-wrap">
                        <CalendarIcon size={17} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div className="item-card-title">{ev.title}</div>
                        <div className="item-card-sub">
                          {eventDateInMonth(ev, viewYear, viewMonth)}
                          {ev.event_time ? ` · ${ev.event_time}` : ''}
                          {ev.location ? ` · ${ev.location}` : ''}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`status-badge ${TYPE_BADGE_CLASS[ev.event_type] || 'status-badge--purple'}`}
                    >
                      {ev.event_type}
                    </span>
                  </div>

                  <div className="detail-grid">
                    <div>
                      <div className="detail-label">Recurrence</div>
                      <div className="detail-value">
                        {ev.is_recurring_yearly ? 'Yearly' : 'One-time'}
                      </div>
                    </div>
                    <div>
                      <div className="detail-label">Status</div>
                      <div className="detail-value">
                        {ev.is_past
                          ? 'Past'
                          : ev.days_until === 0
                            ? 'Today'
                            : `In ${ev.days_until} days`}
                      </div>
                    </div>
                  </div>

                  {ev.description && (
                    <p className="task-board-desc">{ev.description}</p>
                  )}

                  {isAdmin && (
                    <div className="card-actions">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => openEditModal(ev)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-danger-soft"
                        onClick={() => handleDelete(ev.id)}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {isAdmin && showModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-header">
              <h3>{editingId ? 'Edit Event' : 'Add Event'}</h3>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowModal(false)}
              >
                Close
              </button>
            </div>

            <form className="auth-form" onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Event Title *</label>
                <input
                  type="text"
                  className="form-input"
                  required
                  placeholder="e.g., Mira's Birthday"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Event Type</label>
                  <select
                    className="form-select"
                    value={form.event_type}
                    onChange={(e) =>
                      setForm({ ...form, event_type: e.target.value })
                    }
                  >
                    {EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Event Date *</label>
                  <input
                    type="date"
                    className="form-input"
                    required
                    value={form.event_date}
                    onChange={(e) =>
                      setForm({ ...form, event_date: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Event Time</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., 07:00 PM"
                    value={form.event_time}
                    onChange={(e) =>
                      setForm({ ...form, event_time: e.target.value })
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Location</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., At home"
                    value={form.location}
                    onChange={(e) =>
                      setForm({ ...form, location: e.target.value })
                    }
                  />
                </div>
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.is_recurring_yearly}
                  onChange={(e) =>
                    setForm({ ...form, is_recurring_yearly: e.target.checked })
                  }
                />
                <span>Repeat yearly (for birthdays &amp; anniversaries)</span>
              </label>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  rows={2}
                  className="form-textarea"
                  placeholder="Optional notes or celebration details"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-dark" disabled={saving}>
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Save Changes'
                      : 'Add Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
