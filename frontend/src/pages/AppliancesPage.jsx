import { useEffect, useState } from 'react';
import '../styles/Modules.css';
import '../styles/Maintenance.css';
import { apiRequest } from '../api';
import { WrenchIcon } from '../components/Icons';

const FILTER_TABS = ['All', 'Service Due Soon', 'Overdue', 'AMC Expiring'];

const EMPTY_APPLIANCE = {
  name: '',
  brand_model: '',
  purchase_date: '',
  warranty_end_date: '',
  amc_end_date: '',
  next_service_date: '',
  service_interval_days: '',
  technician_name: '',
  technician_phone: '',
  notes: '',
};

const EMPTY_MAINTENANCE = {
  maintenance_type: 'Repair',
  maintenance_date: '',
  cost: '',
  service_provider: '',
  notes: '',
};

const EXPIRY_BADGE = {
  Active: 'status-badge--success',
  'Expiring Soon': 'status-badge--warning',
  Expired: 'status-badge--danger',
  'Not Available': 'status-badge--purple',
};

const SERVICE_BADGE = {
  Scheduled: 'status-badge--success',
  'Due Soon': 'status-badge--warning',
  Overdue: 'status-badge--danger',
  'Not Scheduled': 'status-badge--purple',
};

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function getDateOnlyParts(value) {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return {
      year: value.getUTCFullYear(),
      month: value.getUTCMonth() + 1,
      day: value.getUTCDate(),
    };
  }

  const text = String(value).trim();
  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T|\s)/);
  if (isoMatch) {
    return {
      year: Number(isoMatch[1]),
      month: Number(isoMatch[2]),
      day: Number(isoMatch[3]),
    };
  }

  const rfcMatch = text.match(/^(?:[A-Za-z]{3},\s*)?(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})\b/);
  const month = rfcMatch && MONTHS.findIndex(
    (name) => name.toLowerCase() === rfcMatch[2].toLowerCase()
  );
  if (!rfcMatch || month < 0) return null;

  return {
    year: Number(rfcMatch[3]),
    month: month + 1,
    day: Number(rfcMatch[1]),
  };
}

function formatDateOnly(value) {
  const parts = getDateOnlyParts(value);
  if (!parts) return value || '';
  return `${String(parts.day).padStart(2, '0')} ${MONTHS[parts.month - 1]} ${parts.year}`;
}

function toDateInputValue(value) {
  const parts = getDateOnlyParts(value);
  if (!parts) return '';
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

export default function AppliancesPage({ searchQuery = '', user }) {
  const isAdmin = user?.role === 'Family admin';
  const [appliances, setAppliances] = useState([]);
  const [activeFilter, setActiveFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_APPLIANCE);
  const [saving, setSaving] = useState(false);
  const [maintenanceByAppliance, setMaintenanceByAppliance] = useState({});
  const [expandedMaintenanceId, setExpandedMaintenanceId] = useState(null);
  const [loadingMaintenanceId, setLoadingMaintenanceId] = useState(null);
  const [maintenanceAppliance, setMaintenanceAppliance] = useState(null);
  const [maintenanceForm, setMaintenanceForm] = useState(EMPTY_MAINTENANCE);
  const [savingMaintenance, setSavingMaintenance] = useState(false);
  const [completionRecord, setCompletionRecord] = useState(null);
  const [completionForm, setCompletionForm] = useState({
    completion_date: '',
    cost: '',
    service_provider: '',
    notes: '',
  });

  async function loadAppliances() {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/appliances');
      setAppliances(res.appliances || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    apiRequest('/appliances')
      .then((res) => {
        if (active) setAppliances(res.appliances || []);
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
    setForm(EMPTY_APPLIANCE);
    setShowModal(true);
  }

  function openEditModal(item) {
    setEditingId(item.id);
    setForm({
      name: item.name || '',
      brand_model: item.brand_model || '',
      purchase_date: toDateInputValue(item.purchase_date),
      warranty_end_date: toDateInputValue(item.warranty_end_date),
      amc_end_date: toDateInputValue(item.amc_end_date),
      next_service_date: toDateInputValue(item.next_service_date),
      service_interval_days: item.service_interval_days
        ? String(item.service_interval_days)
        : '',
      technician_name: item.technician_name || '',
      technician_phone: item.technician_phone || '',
      notes: item.notes || '',
    });
    setShowModal(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    const savedApplianceId = editingId;
    const payload = {
      ...form,
      service_interval_days: form.service_interval_days
        ? Number(form.service_interval_days)
        : null,
    };

    try {
      if (editingId) {
        await apiRequest(`/appliances/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/appliances', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setShowModal(false);
      await loadAppliances();
      if (
        savedApplianceId &&
        Object.prototype.hasOwnProperty.call(
          maintenanceByAppliance,
          savedApplianceId
        )
      ) {
        await loadMaintenance(savedApplianceId);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(applianceId) {
    if (!window.confirm('Delete this appliance record?')) return;
    setError('');
    try {
      await apiRequest(`/appliances/${applianceId}`, { method: 'DELETE' });
      await loadAppliances();
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadMaintenance(applianceId) {
    setLoadingMaintenanceId(applianceId);
    setError('');
    try {
      const result = await apiRequest(`/appliances/${applianceId}/maintenance`);
      setMaintenanceByAppliance((previous) => ({
        ...previous,
        [applianceId]: result.maintenance_records || [],
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMaintenanceId(null);
    }
  }

  async function toggleMaintenanceHistory(applianceId) {
    if (expandedMaintenanceId === applianceId) {
      setExpandedMaintenanceId(null);
      return;
    }
    setExpandedMaintenanceId(applianceId);
    if (!Object.prototype.hasOwnProperty.call(maintenanceByAppliance, applianceId)) {
      await loadMaintenance(applianceId);
    }
  }

  function openMaintenanceForm(appliance) {
    setMaintenanceAppliance(appliance);
    setMaintenanceForm(EMPTY_MAINTENANCE);
  }

  async function handleAddMaintenance(e) {
    e.preventDefault();
    if (!maintenanceAppliance) return;
    setError('');
    setSavingMaintenance(true);
    try {
      await apiRequest(
        `/appliances/${maintenanceAppliance.id}/maintenance`,
        {
          method: 'POST',
          body: JSON.stringify({
            ...maintenanceForm,
            cost: maintenanceForm.cost === '' ? null : Number(maintenanceForm.cost),
          }),
        }
      );
      setMaintenanceAppliance(null);
      await loadMaintenance(maintenanceAppliance.id);
      setExpandedMaintenanceId(maintenanceAppliance.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingMaintenance(false);
    }
  }

  function openCompletionForm(record) {
    setCompletionRecord(record);
    setCompletionForm({
      completion_date: '',
      cost: record.cost == null ? '' : String(record.cost),
      service_provider: record.service_provider || '',
      notes: record.notes || '',
    });
  }

  async function handleCompleteMaintenance(e) {
    e.preventDefault();
    if (!completionRecord) return;
    setError('');
    setSavingMaintenance(true);
    try {
      await apiRequest(`/maintenance/${completionRecord.id}/complete`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...completionForm,
          cost: completionForm.cost === '' ? null : Number(completionForm.cost),
        }),
      });
      setCompletionRecord(null);
      await Promise.all([
        loadMaintenance(completionRecord.appliance_id),
        loadAppliances(),
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingMaintenance(false);
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredAppliances = appliances.filter((item) => {
    if (
      activeFilter === 'Service Due Soon' &&
      item.service_status !== 'Due Soon'
    ) {
      return false;
    }
    if (activeFilter === 'Overdue' && item.service_status !== 'Overdue') {
      return false;
    }
    if (
      activeFilter === 'AMC Expiring' &&
      item.amc_status !== 'Expiring Soon' &&
      item.amc_status !== 'Expired'
    ) {
      return false;
    }
    if (normalizedQuery) {
      const haystack =
        `${item.name} ${item.brand_model || ''} ${item.technician_name || ''} ${item.notes || ''}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const serviceDueCount = appliances.filter(
    (a) => a.service_status === 'Due Soon' || a.service_status === 'Overdue'
  ).length;
  const amcExpiringCount = appliances.filter(
    (a) => a.amc_status === 'Expiring Soon' || a.amc_status === 'Expired'
  ).length;
  const warrantyActiveCount = appliances.filter(
    (a) => a.warranty_status === 'Active'
  ).length;

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">
            HOME APPLIANCES & MAINTENANCE
          </div>
          <h2 className="module-banner-title">Appliances &amp; Maintenance</h2>
          <p className="module-banner-sub">
            Track household appliances, warranty periods, AMC renewals,
            service schedules, and technician contacts.
          </p>
        </div>
        <div className="module-banner-actions">
          {isAdmin && (
            <button type="button" className="btn-dark" onClick={openCreateModal}>
              + Add Appliance
            </button>
          )}
        </div>
      </section>

      <div className="module-stats">
        <div className="module-stat-card">
          <span className="module-stat-label">Total Appliances</span>
          <span className="module-stat-value">{appliances.length}</span>
        </div>
        <div className="module-stat-card">
          <span className="module-stat-label">Service Due / Overdue</span>
          <span className="module-stat-value">{serviceDueCount}</span>
        </div>
        <div className="module-stat-card">
          <span className="module-stat-label">AMC Expiring / Expired</span>
          <span className="module-stat-value">{amcExpiringCount}</span>
        </div>
        <div className="module-stat-card">
          <span className="module-stat-label">Under Warranty</span>
          <span className="module-stat-value">{warrantyActiveCount}</span>
        </div>
      </div>

      {error && <div className="auth-error">{error}</div>}

      <div className="toolbar-row">
        <div
          className="filter-pills"
          role="tablist"
          aria-label="Appliance status filter"
        >
          {FILTER_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeFilter === tab}
              className={`filter-pill ${activeFilter === tab ? 'filter-pill--active' : ''}`}
              onClick={() => setActiveFilter(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="empty-state">
          <h3>Loading appliances...</h3>
          <p>Fetching your household appliances and maintenance schedules.</p>
        </div>
      ) : filteredAppliances.length === 0 ? (
        <div className="empty-state">
          <h3>No appliances found</h3>
          <p>
            Click &ldquo;+ Add Appliance&rdquo; to log warranties, AMC dates,
            and service technician details.
          </p>
        </div>
      ) : (
        <div className="cards-grid-3">
          {filteredAppliances.map((item) => (
            <div key={item.id} className="item-card">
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
                    <WrenchIcon size={17} />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div className="item-card-title">{item.name}</div>
                    <div className="item-card-sub">
                      {item.brand_model || 'Brand / model not specified'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="detail-grid">
                <div>
                  <div className="detail-label">Warranty</div>
                  <div className="detail-value">
                    <span
                      className={`status-badge ${EXPIRY_BADGE[item.warranty_status] || 'status-badge--purple'}`}
                    >
                      {item.warranty_status}
                    </span>
                    {item.warranty_end_date && (
                      <div>{formatDateOnly(item.warranty_end_date)}</div>
                    )}
                  </div>
                </div>
                <div>
                  <div className="detail-label">AMC</div>
                  <div className="detail-value">
                    <span
                      className={`status-badge ${EXPIRY_BADGE[item.amc_status] || 'status-badge--purple'}`}
                    >
                      {item.amc_status}
                    </span>
                    {item.amc_end_date && (
                      <div>{formatDateOnly(item.amc_end_date)}</div>
                    )}
                  </div>
                </div>
                <div>
                  <div className="detail-label">Purchase Date</div>
                  <div className="detail-value">
                    {formatDateOnly(item.purchase_date) || 'Not recorded'}
                  </div>
                </div>
                <div>
                  <div className="detail-label">Next Service</div>
                  <div className="detail-value">
                    <span
                      className={`status-badge ${SERVICE_BADGE[item.service_status] || 'status-badge--purple'}`}
                    >
                      {item.service_status}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="detail-label">Service Date</div>
                  <div className="detail-value">
                    {formatDateOnly(item.next_service_date) || 'Not scheduled'}
                  </div>
                </div>
                <div>
                  <div className="detail-label">Technician</div>
                  <div className="detail-value">
                    {item.technician_name || 'Not added'}
                    {item.technician_phone ? ` · ${item.technician_phone}` : ''}
                  </div>
                </div>
                <div>
                  <div className="detail-label">Interval</div>
                  <div className="detail-value">
                    {item.service_interval_days
                      ? `Every ${item.service_interval_days} days`
                      : '—'}
                  </div>
                </div>
              </div>

              {item.notes && <p className="task-board-desc">{item.notes}</p>}

              <div className="card-actions">
                {isAdmin && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => openMaintenanceForm(item)}
                  >
                    + Add Maintenance
                  </button>
                )}
                <button
                  type="button"
                  className="btn-secondary"
                  aria-expanded={expandedMaintenanceId === item.id}
                  onClick={() => toggleMaintenanceHistory(item.id)}
                >
                  {expandedMaintenanceId === item.id
                    ? 'Hide History'
                    : 'Maintenance History'}
                </button>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => openEditModal(item)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-danger-soft"
                      onClick={() => handleDelete(item.id)}
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
              {expandedMaintenanceId === item.id && (
                <section className="maintenance-history" aria-label="Maintenance history">
                  <h4>Maintenance History</h4>
                  {loadingMaintenanceId === item.id ? (
                    <p className="maintenance-empty">Loading history...</p>
                  ) : (maintenanceByAppliance[item.id] || []).length === 0 ? (
                    <p className="maintenance-empty">No maintenance records yet.</p>
                  ) : (
                    <div className="maintenance-record-list">
                      {maintenanceByAppliance[item.id].map((record) => (
                        <article className="maintenance-record" key={record.id}>
                          <div className="maintenance-record-heading">
                            <strong>{record.maintenance_type}</strong>
                            <span
                              className={`status-badge ${
                                record.display_status === 'Completed'
                                  ? 'status-badge--success'
                                  : record.display_status === 'Overdue'
                                    ? 'status-badge--danger'
                                    : record.display_status === 'Cancelled'
                                      ? 'status-badge--purple'
                                      : 'status-badge--warning'
                              }`}
                            >
                              {record.display_status || record.status}
                            </span>
                          </div>
                          <div className="maintenance-record-meta">
                            Scheduled date: {formatDateOnly(record.maintenance_date)}
                            {record.completion_date
                              ? ` · Completed: ${formatDateOnly(record.completion_date)}`
                              : ''}
                            {record.source === 'automatic' ? ' · Automatic' : ' · Manual'}
                          </div>
                          {(record.cost != null || record.service_provider) && (
                            <div className="maintenance-record-meta">
                              {record.cost != null ? `Cost: ${record.cost}` : ''}
                              {record.cost != null && record.service_provider ? ' · ' : ''}
                              {record.service_provider
                                ? `Provider / technician: ${record.service_provider}`
                                : ''}
                            </div>
                          )}
                          {record.notes && (
                            <p className="maintenance-record-notes">{record.notes}</p>
                          )}
                          {isAdmin && record.status === 'Scheduled' && (
                            <button
                              type="button"
                              className="btn-success-soft"
                              onClick={() => openCompletionForm(record)}
                            >
                              Mark Complete
                            </button>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          ))}
        </div>
      )}

      {isAdmin && showModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-header">
              <h3>{editingId ? 'Edit Appliance' : 'Add Appliance'}</h3>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowModal(false)}
              >
                Close
              </button>
            </div>

            <form className="auth-form" onSubmit={handleSave}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Appliance Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    required
                    placeholder="e.g., Water Purifier"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Brand / Model</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., Kent Grand+"
                    value={form.brand_model}
                    onChange={(e) =>
                      setForm({ ...form, brand_model: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Purchase Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.purchase_date}
                    onChange={(e) =>
                      setForm({ ...form, purchase_date: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Warranty End Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.warranty_end_date}
                    onChange={(e) =>
                      setForm({ ...form, warranty_end_date: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">AMC End Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.amc_end_date}
                    onChange={(e) =>
                      setForm({ ...form, amc_end_date: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Next Service Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.next_service_date}
                    onChange={(e) =>
                      setForm({ ...form, next_service_date: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Service Interval (Days)</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    placeholder="e.g., 90"
                    value={form.service_interval_days}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        service_interval_days: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Technician Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., Ramesh Kumar"
                    value={form.technician_name}
                    onChange={(e) =>
                      setForm({ ...form, technician_name: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Technician Phone</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g., +91 98765 43210"
                  value={form.technician_phone}
                  onChange={(e) =>
                    setForm({ ...form, technician_phone: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea
                  rows={2}
                  className="form-textarea"
                  placeholder="Filter type, AMC contract ID, etc."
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
                      : 'Add Appliance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAdmin && maintenanceAppliance && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-header">
              <h3>Add Maintenance · {maintenanceAppliance.name}</h3>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setMaintenanceAppliance(null)}
              >
                Close
              </button>
            </div>
            <form className="auth-form" onSubmit={handleAddMaintenance}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Maintenance Type</label>
                  <select
                    className="form-select"
                    value={maintenanceForm.maintenance_type}
                    onChange={(e) =>
                      setMaintenanceForm({
                        ...maintenanceForm,
                        maintenance_type: e.target.value,
                      })
                    }
                  >
                    <option value="Scheduled">Scheduled service</option>
                    <option value="Repair">Repair</option>
                    <option value="Additional Service">Additional service</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Maintenance Date</label>
                  <input
                    type="date"
                    className="form-input"
                    required
                    value={maintenanceForm.maintenance_date}
                    onChange={(e) =>
                      setMaintenanceForm({
                        ...maintenanceForm,
                        maintenance_date: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Cost</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-input"
                    value={maintenanceForm.cost}
                    onChange={(e) =>
                      setMaintenanceForm({
                        ...maintenanceForm,
                        cost: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Service Provider / Technician</label>
                  <input
                    type="text"
                    className="form-input"
                    value={maintenanceForm.service_provider}
                    onChange={(e) =>
                      setMaintenanceForm({
                        ...maintenanceForm,
                        service_provider: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea
                  rows={3}
                  className="form-textarea"
                  value={maintenanceForm.notes}
                  onChange={(e) =>
                    setMaintenanceForm({
                      ...maintenanceForm,
                      notes: e.target.value,
                    })
                  }
                />
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setMaintenanceAppliance(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-dark" disabled={savingMaintenance}>
                  {savingMaintenance ? 'Saving...' : 'Save Maintenance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAdmin && completionRecord && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-header">
              <h3>Complete Maintenance</h3>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setCompletionRecord(null)}
              >
                Close
              </button>
            </div>
            <form className="auth-form" onSubmit={handleCompleteMaintenance}>
              <div className="form-group">
                <label className="form-label">Completion Date</label>
                <input
                  type="date"
                  className="form-input"
                  required
                  value={completionForm.completion_date}
                  onChange={(e) =>
                    setCompletionForm({
                      ...completionForm,
                      completion_date: e.target.value,
                    })
                  }
                />
              </div>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Cost</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-input"
                    value={completionForm.cost}
                    onChange={(e) =>
                      setCompletionForm({ ...completionForm, cost: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Service Provider / Technician</label>
                  <input
                    type="text"
                    className="form-input"
                    value={completionForm.service_provider}
                    onChange={(e) =>
                      setCompletionForm({
                        ...completionForm,
                        service_provider: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea
                  rows={3}
                  className="form-textarea"
                  value={completionForm.notes}
                  onChange={(e) =>
                    setCompletionForm({ ...completionForm, notes: e.target.value })
                  }
                />
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setCompletionRecord(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-dark" disabled={savingMaintenance}>
                  {savingMaintenance ? 'Saving...' : 'Complete Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
