import { useState } from 'react';
import '../styles/Dashboard.css';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  CheckIcon,
  CheckSquareIcon,
  FileTextIcon,
  ShieldPlusIcon,
  ShoppingBagIcon,
  UsersIcon,
  WrenchIcon,
} from '../components/Icons';

const UPCOMING_EVENTS = [
  {
    id: 1,
    day: '04',
    weekday: 'FRI',
    title: 'Family dinner',
    meta: '7:00 PM · At home',
    tag: 'Family',
  },
  {
    id: 2,
    day: '05',
    weekday: 'SAT',
    title: "Mira's piano recital",
    meta: '11:00 AM · Harmony Music School',
    tag: 'School',
  },
  {
    id: 3,
    day: '07',
    weekday: 'MON',
    title: 'Family Gathering',
    meta: '06:00 pM · At home',
    tag: null,
  },
];

const INITIAL_TASKS = [
  {
    id: 1,
    title: 'Renew home insurance',
    meta: 'Anisha · Dec 4',
    badge: 'Due today',
    badgeVariant: 'danger',
    completed: false,
  },
  {
    id: 2,
    title: 'Order water filter',
    meta: 'Rohan · Dec 5',
    badge: 'Tomorrow',
    badgeVariant: 'warning',
    completed: false,
  },
  {
    id: 3,
    title: "Upload Mira's school forms",
    meta: 'Anisha · Dec 6',
    badge: 'Dec 6',
    badgeVariant: 'purple',
    completed: false,
  },
];

const RECENT_ACTIVITY = [
  {
    id: 1,
    title: 'Home insurance policy added',
    description: 'Rohan uploaded a document',
    time: '2 hours ago',
    icon: FileTextIcon,
  },
  {
    id: 2,
    title: 'Air purifier filters requested',
    description: 'Anisha submitted a purchase request',
    time: 'Yesterday',
    icon: ShoppingBagIcon,
  },
  {
    id: 3,
    title: 'Emergency profile updated',
    description: "Anisha updated Mira's emergency details",
    time: 'Yesterday',
    icon: ShieldPlusIcon,
  },
];

const REMINDERS = [
  {
    id: 1,
    title: 'Water purifier service',
    meta: 'Scheduled for Dec 7',
    badge: 'In 3 days',
    badgeVariant: 'warning',
    icon: CalendarIcon,
  },
  {
    id: 2,
    title: 'Home insurance renewal',
    meta: 'Policy expires Dec 15',
    badge: 'Dec 15',
    badgeVariant: 'purple',
    icon: FileTextIcon,
  },
];

export default function Dashboard({ onNavigate, searchQuery = '' }) {
  const [tasks, setTasks] = useState(INITIAL_TASKS);

  const completedCount = 2 + tasks.filter((t) => t.completed).length;
  const totalTasksCount = 5;
  const openTasksCount = tasks.filter((t) => !t.completed).length;
  const progressPercent = Math.round((completedCount / totalTasksCount) * 100);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredEvents = normalizedQuery
    ? UPCOMING_EVENTS.filter(
        (e) =>
          e.title.toLowerCase().includes(normalizedQuery) ||
          e.meta.toLowerCase().includes(normalizedQuery)
      )
    : UPCOMING_EVENTS;

  const filteredTasks = normalizedQuery
    ? tasks.filter(
        (t) =>
          t.title.toLowerCase().includes(normalizedQuery) ||
          t.meta.toLowerCase().includes(normalizedQuery)
      )
    : tasks;

  const filteredActivity = normalizedQuery
    ? RECENT_ACTIVITY.filter(
        (a) =>
          a.title.toLowerCase().includes(normalizedQuery) ||
          a.description.toLowerCase().includes(normalizedQuery)
      )
    : RECENT_ACTIVITY;

  const filteredReminders = normalizedQuery
    ? REMINDERS.filter(
        (r) =>
          r.title.toLowerCase().includes(normalizedQuery) ||
          r.meta.toLowerCase().includes(normalizedQuery)
      )
    : REMINDERS;

  function toggleTask(taskId) {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId ? { ...task, completed: !task.completed } : task
      )
    );
  }

  const statCards = [
    {
      id: 'members',
      label: 'Family members',
      value: 4,
      icon: UsersIcon,
    },
    {
      id: 'documents',
      label: 'Saved documents',
      value: 12,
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
      value: 1,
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
            <span>FRIDAY, DECEMBER 4</span>
          </div>
          <h2 className="hero-title">Your family, in sync.</h2>
          <p className="hero-subtitle">
            See what&apos;s coming up and what needs your attention.
          </p>
        </div>

        <div className="agenda-card">
          <div className="agenda-date-badge">
            <span className="agenda-month">DEC</span>
            <span className="agenda-day">04</span>
          </div>
          <div className="agenda-details">
            <span className="agenda-label">ON THE AGENDA</span>
            <strong className="agenda-main">1 event today</strong>
            <span className="agenda-sub">
              {openTasksCount > 0 ? '1 task due today' : 'All tasks caught up'}
            </span>
          </div>
        </div>
      </section>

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
              <label key={task.id} className="list-row list-row--interactive">
                <span className="list-row-left">
                  <input
                    type="checkbox"
                    className="task-checkbox-native"
                    checked={task.completed}
                    onChange={() => toggleTask(task.id)}
                  />
                  <span
                    className={`task-checkbox ${task.completed ? 'task-checkbox--checked' : ''}`}
                    aria-hidden="true"
                  >
                    {task.completed && <CheckIcon size={11} />}
                  </span>
                  <span className="list-row-text">
                    <span
                      className={`list-row-title ${task.completed ? 'list-row-title--done' : ''}`}
                    >
                      {task.title}
                    </span>
                    <span className="list-row-meta">{task.meta}</span>
                  </span>
                </span>
                <span className={`status-badge status-badge--${task.badgeVariant}`}>
                  {(task.badgeVariant === 'danger' ||
                    task.badgeVariant === 'warning') && (
                    <span className="status-dot" aria-hidden="true" />
                  )}
                  {task.badge}
                </span>
              </label>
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
            {filteredActivity.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.id} className="list-row">
                  <div className="list-row-left">
                    <span className="activity-icon-wrap">
                      <Icon size={16} />
                    </span>
                    <div className="list-row-text">
                      <span className="list-row-title">{item.title}</span>
                      <span className="list-row-meta">{item.description}</span>
                    </div>
                  </div>
                  <span className="activity-time">{item.time}</span>
                </div>
              );
            })}
            {filteredActivity.length === 0 && (
              <p className="empty-state">No matching recent activity.</p>
            )}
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
            <span>Automatic reminders are on</span>
          </div>
        </div>
      </section>
    </div>
  );
}
