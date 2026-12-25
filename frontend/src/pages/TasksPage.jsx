import { useEffect, useState } from 'react';
import '../styles/Modules.css';
import { apiRequest } from '../api';
import { CheckIcon } from '../components/Icons';

const STATUS_TABS = ['All', 'Pending', 'In Progress', 'Completed'];

const EMPTY_TASK = {
  title: '',
  description: '',
  assigned_to: '',
  priority: 'Medium',
  category: 'Household',
  status: 'Pending',
  due_date: '',
};

const PRIORITY_CLASS = {
  High: 'status-badge--danger',
  Medium: 'status-badge--warning',
  Low: 'status-badge--purple',
};

export default function TasksPage({ searchQuery = '' }) {
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_TASK);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [taskRes, famRes, authRes] = await Promise.all([
        apiRequest('/tasks'),
        apiRequest('/family'),
        apiRequest('/auth/me'),
      ]);
      setTasks(taskRes.tasks || []);
      setMembers(famRes.members || []);
      setCurrentUser(authRes.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('/tasks'),
      apiRequest('/family'),
      apiRequest('/auth/me'),
    ])
      .then(([taskRes, famRes, authRes]) => {
        if (!active) return;
        setTasks(taskRes.tasks || []);
        setMembers(famRes.members || []);
        setCurrentUser(authRes.user);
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

  const isAdmin = currentUser?.role === 'Family admin';

  function openCreateModal() {
    setEditingId(null);
    setForm({
      ...EMPTY_TASK,
      assigned_to: isAdmin ? '' : String(currentUser?.id || ''),
    });
    setShowModal(true);
  }

  function openEditModal(task) {
    setEditingId(task.id);
    setForm({
      title: task.title || '',
      description: task.description || '',
      assigned_to: task.assigned_to ? String(task.assigned_to) : '',
      priority: task.priority || 'Medium',
      category: task.category || 'Household',
      status: task.status || 'Pending',
      due_date: task.due_date || '',
    });
    setShowModal(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    const payload = {
      ...form,
      assigned_to: isAdmin
        ? form.assigned_to
          ? Number(form.assigned_to)
          : null
        : Number(currentUser.id),
      status: editingId ? form.status : 'Pending',
    };

    try {
      if (editingId) {
        await apiRequest(`/tasks/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/tasks', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setShowModal(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStatusChange(task, nextStatus) {
    setError('');
    try {
      const data = await apiRequest(`/tasks/${task.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? data.task : item))
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    setError('');
    try {
      await apiRequest(`/tasks/${id}`, { method: 'DELETE' });
      setTasks((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  const visibleTasks = tasks.filter(
    (task) =>
      isAdmin ||
      (currentUser &&
        (task.assigned_to == null ||
          Number(task.assigned_to) === Number(currentUser.id)))
  );
  const pendingCount = visibleTasks.filter((t) => t.status === 'Pending').length;
  const inProgressCount = visibleTasks.filter((t) => t.status === 'In Progress').length;
  const completedCount = visibleTasks.filter((t) => t.status === 'Completed').length;

  const query = searchQuery.trim().toLowerCase();
  const filteredTasks = visibleTasks.filter((task) => {
    if (activeTab !== 'All' && task.status !== activeTab) return false;
    if (
      assigneeFilter !== 'All' &&
      String(task.assigned_to || '') !== assigneeFilter
    ) {
      return false;
    }
    if (!query) return true;
    return (
      task.title.toLowerCase().includes(query) ||
      (task.description || '').toLowerCase().includes(query) ||
      (task.assigned_name || '').toLowerCase().includes(query)
    );
  });

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">TASK MANAGEMENT</div>
          <h2 className="module-banner-title">Family Tasks</h2>
          <p className="module-banner-sub">
            Create chores and action items, assign clear ownership to family
            members, and track pending vs. completed work.
          </p>
        </div>
        <div className="module-banner-actions">
          {currentUser && (
            <button type="button" className="btn-dark" onClick={openCreateModal}>
              + Create Task
            </button>
          )}
        </div>
      </section>

      {error && <div className="alert-box alert-box--error">{error}</div>}

      <div className="module-stats">
        <div className="module-stat-card">
          <div className="module-stat-label">Total Tasks</div>
          <div className="module-stat-value">{visibleTasks.length}</div>
        </div>
        <div className="module-stat-card">
          <div className="module-stat-label">Pending</div>
          <div className="module-stat-value">{pendingCount}</div>
        </div>
        <div className="module-stat-card">
          <div className="module-stat-label">In Progress</div>
          <div className="module-stat-value">{inProgressCount}</div>
        </div>
        <div className="module-stat-card">
          <div className="module-stat-label">Completed</div>
          <div className="module-stat-value">{completedCount}</div>
        </div>
      </div>

      <div className="toolbar-row">
        <div className="filter-pills">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              className={`filter-pill ${
                activeTab === tab ? 'filter-pill--active' : ''
              }`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        {isAdmin && (
          <select
            className="form-select"
            style={{ width: '210px' }}
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            aria-label="Filter by member"
          >
            <option value="All">All family members</option>
            {members.map((m) => (
              <option key={m.id} value={String(m.id)}>
                {m.full_name}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="card">Loading family tasks...</div>
      ) : filteredTasks.length === 0 ? (
        <div className="empty-state">
          <h3>No tasks in this view</h3>
          <p>Create a new household task and assign it to a family member.</p>
          {currentUser && (
            <button type="button" className="btn-dark" onClick={openCreateModal}>
              + Create Task
            </button>
          )}
        </div>
      ) : (
        <div className="task-board-list">
          {filteredTasks.map((task) => {
            const isDone = task.status === 'Completed';
            const canEditTask =
              isAdmin ||
              (currentUser &&
                Number(task.created_by) === Number(currentUser.id) &&
                Number(task.assigned_to) === Number(currentUser.id));
            const canUpdateStatus =
              isAdmin ||
              (currentUser &&
                Number(task.assigned_to) === Number(currentUser.id));
            return (
              <div key={task.id} className="task-board-row">
                <div className="task-board-left">
                  {canUpdateStatus && (
                    <button
                      type="button"
                      className={`task-board-check ${
                        isDone ? 'task-board-check--done' : ''
                      }`}
                      onClick={() =>
                        handleStatusChange(task, isDone ? 'Pending' : 'Completed')
                      }
                      aria-label={isDone ? 'Mark pending' : 'Mark completed'}
                    >
                      {isDone && <CheckIcon size={13} />}
                    </button>
                  )}

                  <div>
                    <div
                      className={`task-board-title ${
                        isDone ? 'task-board-title--done' : ''
                      }`}
                    >
                      {task.title}
                    </div>
                    {task.description && (
                      <div className="task-board-desc">{task.description}</div>
                    )}
                    <div className="task-board-meta">
                      <span>
                        Assigned:{' '}
                        <strong>{task.assigned_name || 'Unassigned'}</strong>
                      </span>
                      <span>Category: {task.category || 'Household'}</span>
                      <span>Due: {task.due_date || 'No due date'}</span>
                    </div>
                  </div>
                </div>

                <div className="task-board-right">
                  <span
                    className={`status-badge ${
                      PRIORITY_CLASS[task.priority] || 'status-badge--purple'
                    }`}
                  >
                    {task.priority}
                  </span>

                  {canUpdateStatus && (
                    <select
                      className="form-select"
                      style={{ width: '132px', padding: '7px 10px' }}
                      value={task.status}
                      onChange={(e) => handleStatusChange(task, e.target.value)}
                      aria-label="Task status"
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  )}

                  {canEditTask && (
                    <>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => openEditModal(task)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-danger-soft"
                        onClick={() => handleDelete(task.id)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingId ? 'Edit Task' : 'Create Task'}</h3>
              <button type="button" onClick={() => setShowModal(false)}>
                ✕
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Task Title</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Pick up groceries or Renew passport"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  rows={2}
                  className="form-textarea"
                  placeholder="Add helpful instructions or notes"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  {isAdmin ? (
                    <>
                      <label className="form-label">Assign To</label>
                      <select
                        className="form-select"
                        value={form.assigned_to}
                        onChange={(e) =>
                          setForm({ ...form, assigned_to: e.target.value })
                        }
                      >
                        <option value="">Unassigned (shared task)</option>
                        {members.map((m) => (
                          <option key={m.id} value={String(m.id)}>
                            {m.full_name}
                          </option>
                        ))}
                      </select>
                    </>
                  ) : (
                    <>
                      <label className="form-label">Assigned To</label>
                      <div className="form-input">
                        {currentUser?.full_name || 'You'}
                      </div>
                    </>
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">Due Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.due_date}
                    onChange={(e) =>
                      setForm({ ...form, due_date: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Priority</label>
                  <select
                    className="form-select"
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value })
                    }
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Household, School, Bills..."
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                  />
                </div>
              </div>

              {editingId && (
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    className="form-select"
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              )}

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-dark">
                  {editingId ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
