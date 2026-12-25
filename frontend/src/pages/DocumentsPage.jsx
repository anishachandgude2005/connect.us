import { useEffect, useState } from 'react';
import '../styles/Modules.css';
import { apiRequest } from '../api';
import { FileTextIcon } from '../components/Icons';

const STATUS_TABS = ['All', 'Active', 'Expiring Soon', 'Expired'];

const CATEGORIES = [
  'Passport',
  'Insurance',
  'ID Card',
  'Property',
  'Medical',
  'Vehicle',
  'Financial',
  'Other',
];

const EMPTY_DOCUMENT = {
  title: '',
  category: 'Passport',
  owner_id: '',
  expiry_date: '',
  cloud_link: '',
  notes: '',
};

const STATUS_BADGE_CLASS = {
  Active: 'status-badge--success',
  'Expiring Soon': 'status-badge--warning',
  Expired: 'status-badge--danger',
};

export default function DocumentsPage({ searchQuery = '', user }) {
  const isAdmin = user?.role === 'Family admin';
  const [documents, setDocuments] = useState([]);
  const [members, setMembers] = useState([]);
  const [activeStatus, setActiveStatus] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_DOCUMENT);
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [docRes, famRes] = await Promise.all([
        apiRequest('/documents'),
        apiRequest('/family'),
      ]);
      setDocuments(docRes.documents || []);
      setMembers(famRes.members || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([apiRequest('/documents'), apiRequest('/family')])
      .then(([docRes, famRes]) => {
        if (!active) return;
        setDocuments(docRes.documents || []);
        setMembers(famRes.members || []);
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

  function openCreateModal() {
    setEditingId(null);
    setForm(EMPTY_DOCUMENT);
    setShowModal(true);
  }

  function openEditModal(doc) {
    setEditingId(doc.id);
    setForm({
      title: doc.title || '',
      category: doc.category || 'Other',
      owner_id: doc.owner_id ? String(doc.owner_id) : '',
      expiry_date: doc.expiry_date || '',
      cloud_link: doc.cloud_link || '',
      notes: doc.notes || '',
    });
    setShowModal(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    const payload = {
      ...form,
      owner_id: form.owner_id ? Number(form.owner_id) : null,
    };

    try {
      if (editingId) {
        await apiRequest(`/documents/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/documents', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setShowModal(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(docId) {
    if (!window.confirm('Delete this document record?')) return;
    setError('');
    try {
      await apiRequest(`/documents/${docId}`, { method: 'DELETE' });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredDocuments = documents.filter((doc) => {
    if (activeStatus !== 'All' && doc.status !== activeStatus) return false;
    if (categoryFilter !== 'All' && doc.category !== categoryFilter) return false;
    if (normalizedQuery) {
      const haystack =
        `${doc.title} ${doc.category} ${doc.owner_name || ''} ${doc.notes || ''}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const activeCount = documents.filter((d) => d.status === 'Active').length;
  const expiringCount = documents.filter(
    (d) => d.status === 'Expiring Soon'
  ).length;
  const expiredCount = documents.filter((d) => d.status === 'Expired').length;

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">DOCUMENT VAULT & EXPIRY ENGINE</div>
          <h2 className="module-banner-title">Family Documents</h2>
          <p className="module-banner-sub">
            Track important family documents, expiry dates, and secure external
            cloud links. Expiring documents automatically create renewal tasks.
          </p>
        </div>
        <div className="module-banner-actions">
          {isAdmin && (
            <button type="button" className="btn-dark" onClick={openCreateModal}>
              + Add Document
            </button>
          )}
        </div>
      </section>

      <div className="module-stats">
        <div className="module-stat-card">
          <span className="module-stat-label">Total Documents</span>
          <span className="module-stat-value">{documents.length}</span>
        </div>
        <div className="module-stat-card">
          <span className="module-stat-label">Active</span>
          <span className="module-stat-value">{activeCount}</span>
        </div>
        <div className="module-stat-card">
          <span className="module-stat-label">Expiring Soon</span>
          <span className="module-stat-value">{expiringCount}</span>
        </div>
        <div className="module-stat-card">
          <span className="module-stat-label">Expired</span>
          <span className="module-stat-value">{expiredCount}</span>
        </div>
      </div>

      {error && <div className="auth-error">{error}</div>}

      <div className="toolbar-row">
        <div className="filter-pills" role="tablist" aria-label="Document status filter">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeStatus === tab}
              className={`filter-pill ${activeStatus === tab ? 'filter-pill--active' : ''}`}
              onClick={() => setActiveStatus(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        <select
          className="form-select"
          style={{ width: 'auto', minWidth: '180px' }}
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="All">All categories</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="empty-state">
          <h3>Loading documents...</h3>
          <p>Fetching your family document vault.</p>
        </div>
      ) : filteredDocuments.length === 0 ? (
        <div className="empty-state">
          <h3>No documents found</h3>
          <p>
            Click &ldquo;+ Add Document&rdquo; to record passports, insurance
            policies, or IDs with their expiry dates.
          </p>
        </div>
      ) : (
        <div className="cards-grid-3">
          {filteredDocuments.map((doc) => (
            <div key={doc.id} className="item-card">
              <div className="item-card-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <span className="activity-icon-wrap">
                    <FileTextIcon size={17} />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div className="item-card-title">{doc.title}</div>
                    <div className="item-card-sub">{doc.category}</div>
                  </div>
                </div>
                <span
                  className={`status-badge ${STATUS_BADGE_CLASS[doc.status] || 'status-badge--purple'}`}
                >
                  {doc.status}
                </span>
              </div>

              <div className="detail-grid">
                <div>
                  <div className="detail-label">Owner</div>
                  <div className="detail-value">
                    {doc.owner_name || 'Unassigned'}
                  </div>
                </div>
                <div>
                  <div className="detail-label">Expiry Date</div>
                  <div className="detail-value">
                    {doc.expiry_date || 'No expiry'}
                  </div>
                </div>
              </div>

              {doc.notes && <p className="task-board-desc">{doc.notes}</p>}

              <div className="card-actions">
                {doc.cloud_link && (
                  <a
                    href={doc.cloud_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary"
                  >
                    Open Link
                  </a>
                )}
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => openEditModal(doc)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-danger-soft"
                      onClick={() => handleDelete(doc.id)}
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {isAdmin && showModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-header">
              <h3>{editingId ? 'Edit Document' : 'Add Document'}</h3>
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
                <label className="form-label">Document Title *</label>
                <input
                  type="text"
                  className="form-input"
                  required
                  placeholder="e.g., Anisha's Passport"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select
                    className="form-select"
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Document Owner</label>
                  <select
                    className="form-select"
                    value={form.owner_id}
                    onChange={(e) =>
                      setForm({ ...form, owner_id: e.target.value })
                    }
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.id} value={String(m.id)}>
                        {m.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Expiry Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.expiry_date}
                    onChange={(e) =>
                      setForm({ ...form, expiry_date: e.target.value })
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">External Cloud Link</label>
                  <input
                    type="url"
                    className="form-input"
                    placeholder="https://drive.google.com/..."
                    value={form.cloud_link}
                    onChange={(e) =>
                      setForm({ ...form, cloud_link: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea
                  rows={3}
                  className="form-textarea"
                  placeholder="Policy number, renewal instructions, etc."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
                      : 'Add Document'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
