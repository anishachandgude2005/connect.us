import { useEffect, useState } from 'react';
import '../styles/Dashboard.css';
import { apiRequest } from '../api';
import { EXPIRY_WARNING_DAYS } from '../constants/expiry';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  CheckIcon,
  CheckSquareIcon,
  FileTextIcon,
  UsersIcon,
  WrenchIcon,
} from '../components/Icons';

export default function Dashboard({ onNavigate, searchQuery = '', user }) {
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [summary, setSummary] = useState({
    members: 0,
    documents: 0,
    appliancesDue: 0,
  });
  const [summaryError, setSummaryError] = useState('');
  const [taskError, setTaskError] = useState('');
  const isAdmin = user?.role === 'Family admin';

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      apiRequest('/tasks'),
      apiRequest('/events'),
      apiRequest('/family'),
      apiRequest('/documents'),
      apiRequest('/appliances'),
    ]).then(([taskResult, eventResult, familyResult, documentResult, applianceResult]) => {
      if (!active) return;
      if (taskResult.status === 'fulfilled') {
        setTasks(taskResult.value.tasks || []);
      } else {
        setTaskError(taskResult.reason.message);
      }
      const failedSummaryRequests = [
        ['events', eventResult],
        ['family members', familyResult],
        ['documents', documentResult],
        ['appliances', applianceResult],
      ]
        .filter(([, result]) => result.status === 'rejected')
        .map(([label]) => label);
      if (failedSummaryRequests.length) {
        setSummaryError(
          `Could not load dashboard data for ${failedSummaryRequests.join(', ')}.`
        );
      }
      if (eventResult.status === 'fulfilled') {
        setEvents(eventResult.value.events || []);
      }
      setSummary({
        members:
          familyResult.status === 'fulfilled'
            ? (familyResult.value.members || []).length
            : 0,
        documents:
          documentResult.status === 'fulfilled'
            ? (documentResult.value.documents || []).length
            : 0,
        appliancesDue:
          applianceResult.status === 'fulfilled'
            ? (applianceResult.value.appliances || []).filter(
                (appliance) =>
                  appliance.days_until_next_maintenance !== null &&
                  appliance.days_until_next_maintenance <= EXPIRY_WARNING_DAYS
              ).length
            : 0,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const completedCount = tasks.filter((task) => task.status === 'Completed').length;
  const totalTasksCount = tasks.length;
  const openTasksCount = tasks.filter((task) => task.status !== 'Completed').length;
  const progressPercent = totalTasksCount
    ? Math.round((completedCount / totalTasksCount) * 100)
    : 0;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const upcomingEvents = events
    .filter((event) => event.days_until >= 0)
    .slice(0, 3)
    .map((event) => {
      const occurrence = event.next_occurrence || event.event_date;
      const [year, month, day] = occurrence.slice(0, 10).split('-').map(Number);
      const occurrenceDate = new Date(year, month - 1, day);
      return {
        ...event,
        day: String(day).padStart(2, '0'),
        weekday: occurrenceDate
          .toLocaleDateString('en-US', { weekday: 'short' })
          .toUpperCase(),
        tag: event.event_type,
        meta: [event.event_time, event.location].filter(Boolean).join(' · ') ||
          `In ${event.days_until} days`,
      };
    });
  const filteredEvents = normalizedQuery
    ? upcomingEvents.filter(
        (event) =>
          event.title.toLowerCase().includes(normalizedQuery) ||
          event.meta.toLowerCase().includes(normalizedQuery)
      )
    : upcomingEvents;

  const filteredTasks = normalizedQuery
    ? tasks.filter(
        (t) =>
        (t.title || '').toLowerCase().includes(normalizedQuery) ||
        (t.assigned_name || '').toLowerCase().includes(normalizedQuery)
      )
    : tasks;

  const reminders = tasks
    .filter((task) => task.status !== 'Completed' && task.due_date)
    .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
    .slice(0, 2)
    .map((task) => ({
      id: task.id,
      title: task.title,
      meta: `Due ${task.due_date}`,
      badge: task.due_date,
      badgeVariant: 'warning',
      icon: CheckSquareIcon,
    }));
  const filteredReminders = normalizedQuery
    ? reminders.filter(
        (reminder) =>
          reminder.title.toLowerCase().includes(normalizedQuery) ||
          reminder.meta.toLowerCase().includes(normalizedQuery)
      )
    : reminders;

  const todayKey = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  })();
  const eventsToday = events.filter(
    (event) => (event.next_occurrence || event.event_date).slice(0, 10) === todayKey
  ).length;
  const tasksDueToday = tasks.filter(
    (task) => task.status !== 'Completed' && task.due_date === todayKey
  ).length;
  const todayDate = new Date();
  const todayLabel = todayDate
    .toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    })
    .toUpperCase();
  const todayMonth = todayDate
    .toLocaleDateString('en-US', { month: 'short' })
    .toUpperCase();
  const todayDay = String(todayDate.getDate()).padStart(2, '0');

  async function toggleTask(task) {
    setTaskError('');
    try {
      const response = await apiRequest(`/tasks/${task.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: task.status === 'Completed' ? 'Pending' : 'Completed',
        }),
      });
      setTasks((previous) =>
        previous.map((item) => (item.id === task.id ? response.task : item))
      );
    } catch (error) {
      setTaskError(error.message);
    }
  }

  const statCards = [
    {
      id: 'members',
      label: 'Family members',
      value: summary.members,
      icon: UsersIcon,
    },
    {
      id: 'documents',
      label: 'Saved documents',
      value: summary.documents,
      icon: FileTextIcon,
    },
    {
      id: 'tasks',
      label: 'Open tasks',
      value: openTasksCount,
      icon: CheckSquareIcon,
    },
    {
      id: 'appliances',
      label: 'Maintenance due',
      value: summary.appliancesDue,
      icon: WrenchIcon,
    },
  ];

  return (
    <div className="dashboard">
      {/* Hero Banner */}
      <section className="hero-banner" aria-label="Today's summary">
        <div className="hero-rings" aria-hidden="true">
          <span className="hero-ring hero-ring--1" />
          <span className="hero-ring hero-ring--2" />
          <span className="hero-ring hero-ring--3" />
        </div>

        <div className="hero-content">
          <div className="hero-date">
            <CalendarIcon size={14} />
            <span>{todayLabel}</span>
          </div>
          <h2 className="hero-title">Your family, in sync.</h2>
          <p className="hero-subtitle">
            See what&apos;s coming up and what needs your attention.
          </p>
        </div>

        <div className="agenda-card">
          <div className="agenda-date-badge">
            <span className="agenda-month">{todayMonth}</span>
            <span className="agenda-day">{todayDay}</span>
          </div>
          <div className="agenda-details">
            <span className="agenda-label">ON THE AGENDA</span>
            <strong className="agenda-main">
              {eventsToday} event{eventsToday === 1 ? '' : 's'} today
            </strong>
            <span className="agenda-sub">
              {tasksDueToday > 0
                ? `${tasksDueToday} task${tasksDueToday === 1 ? '' : 's'} due today`
                : 'No tasks due today'}
            </span>
          </div>
        </div>
      </section>

      {summaryError && <div className="alert-box alert-box--error">{summaryError}</div>}

      {/* KPI Stat Cards */}
      <section className="stats-grid" aria-label="Key metrics">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <button
              key={stat.id}
              type="button"
              className="stat-card"
              onClick={() => onNavigate(stat.id)}
            >
              <div className="stat-card-left">
                <span className="stat-icon-wrap">
                  <Icon size={19} />
                </span>
                <div className="stat-text">
                  <span className="stat-label">{stat.label}</span>
                  <span className="stat-value">{stat.value}</span>
                </div>
              </div>
              <ArrowUpRightIcon className="stat-arrow" size={16} />
            </button>
          );
        })}
      </section>

      {/* Middle Row: Upcoming Events & Family Tasks */}
      <section className="content-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Upcoming events</h3>
              <p className="card-subtitle">
                What&apos;s on the family calendar this week
              </p>
            </div>
            <button
              type="button"
              className="card-action-btn"
              onClick={() => onNavigate('calendar')}
            >
              <span>View calendar</span>
              <ArrowRightIcon size={13} />
            </button>
          </div>

          <div className="card-list">
            {filteredEvents.map((event) => (
              <div key={event.id} className="list-row">
                <div className="list-row-left">
                  <div className="date-pill">
                    <span className="date-pill-day">{event.day}</span>
                    <span className="date-pill-weekday">{event.weekday}</span>
                  </div>
                  <div className="list-row-text">
                    <span className="list-row-title">{event.title}</span>
                    <span className="list-row-meta">{event.meta}</span>
                  </div>
                </div>
                {event.tag && (
                  <span className="status-badge status-badge--purple">
                    {event.tag}
                  </span>
                )}
              </div>
            ))}
            {filteredEvents.length === 0 && (
              <p className="empty-state">No matching upcoming events.</p>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Family tasks</h3>
              <p className="card-subtitle">
                A shared checklist for the household
              </p>
            </div>
            <button
              type="button"
              className="card-action-btn"
              onClick={() => onNavigate('tasks')}
            >
              <span>View tasks</span>
              <ArrowRightIcon size={13} />
            </button>
          </div>

          {taskError && <div className="alert-box alert-box--error">{taskError}</div>}
          <div className="progress-row">
            <div className="progress-track" role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
              <div
                className="progress-fill"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="progress-label">
              {completedCount} of {totalTasksCount} complete
            </span>
          </div>

          <div className="card-list">
            {filteredTasks.map((task) => (
              <div key={task.id} className="list-row">
                <span className="list-row-left">
                  {(isAdmin || Number(task.assigned_to) === Number(user?.id)) && (
                    <label>
                      <input
                        type="checkbox"
                        className="task-checkbox-native"
                        checked={task.status === 'Completed'}
                        onChange={() => toggleTask(task)}
                      />
                      <span
                        className={`task-checkbox ${task.status === 'Completed' ? 'task-checkbox--checked' : ''}`}
                        aria-hidden="true"
                      >
                        {task.status === 'Completed' && <CheckIcon size={11} />}
                      </span>
                    </label>
                  )}
                  <span className="list-row-text">
                    <span
                      className={`list-row-title ${task.status === 'Completed' ? 'list-row-title--done' : ''}`}
                    >
                      {task.title}
                    </span>
                    <span className="list-row-meta">
                      {task.assigned_name || 'Shared task'} · {task.due_date || 'No due date'}
                    </span>
                  </span>
                </span>
                <span className={`status-badge ${task.status === 'Completed' ? 'status-badge--success' : 'status-badge--warning'}`}>
                  {task.status}
                </span>
              </div>
            ))}
            {filteredTasks.length === 0 && (
              <p className="empty-state">No matching family tasks.</p>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Row: Recent Activity & Reminders */}
      <section className="content-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Recent activity</h3>
              <p className="card-subtitle">
                The latest updates from your family
              </p>
            </div>
            <button
              type="button"
              className="card-action-btn"
              onClick={() => onNavigate('documents')}
            >
              <span>View activity</span>
              <ArrowRightIcon size={13} />
            </button>
          </div>

          <div className="card-list">
            <p className="empty-state">
              Recent activity is not available yet.
            </p>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Reminders</h3>
              <p className="card-subtitle">
                Automatic nudges for important dates
              </p>
            </div>
            <button
              type="button"
              className="card-action-btn"
              onClick={() => onNavigate('calendar')}
            >
              <span>View all</span>
              <ArrowRightIcon size={13} />
            </button>
          </div>

          <div className="card-list">
            {filteredReminders.map((reminder) => {
              const Icon = reminder.icon;
              return (
                <div key={reminder.id} className="list-row">
                  <div className="list-row-left">
                    <span className="activity-icon-wrap">
                      <Icon size={16} />
                    </span>
                    <div className="list-row-text">
                      <span className="list-row-title">{reminder.title}</span>
                      <span className="list-row-meta">{reminder.meta}</span>
                    </div>
                  </div>
                  <span
                    className={`status-badge status-badge--${reminder.badgeVariant}`}
                  >
                    {reminder.badgeVariant === 'warning' && (
                      <span className="status-dot" aria-hidden="true" />
                    )}
                    {reminder.badge}
                  </span>
                </div>
              );
            })}
            {filteredReminders.length === 0 && (
              <p className="empty-state">No matching reminders.</p>
            )}
          </div>

          <div className="card-footer-note">
            <CheckIcon size={13} />
            <span>Upcoming task due dates</span>
          </div>
        </div>
      </section>
    </div>
  );
}
