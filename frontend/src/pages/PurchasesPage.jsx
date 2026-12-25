import { useEffect, useState } from 'react';
import '../styles/Modules.css';
import { apiRequest } from '../api';

const STATUS_TABS = ['All', 'Requested', 'Approved', 'Ordered', 'Delivered', 'Rejected'];
const WORKFLOW_STEPS = ['Requested', 'Approved', 'Ordered', 'Delivered'];

const STATUS_BADGE = {
  Requested: 'status-badge--warning',
  Approved: 'status-badge--purple',
  Ordered: 'status-badge--purple',
  Delivered: 'status-badge--success',
  Rejected: 'status-badge--danger',
};

const EMPTY_FORM = {
  item_name: '',
  product_url: '',
  estimated_price: '',
  quantity: 1,
  priority: 'Medium',
  notes: '',
};

export default function PurchasesPage({ searchQuery = '', user }) {
  const isAdmin = user?.role === 'Family admin';
  const [items, setItems] = useState([]);
  const [activeTab, setActiveTab] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const [trackingModalItem, setTrackingModalItem] = useState(null);
  const [trackingForm, setTrackingForm] = useState({
    status: 'Ordered',
    tracking_note: '',
    expected_delivery: '',
    rejection_reason: '',
  });

  async function loadPurchases() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/purchases');
      setItems(data.purchases || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    apiRequest('/purchases')
      .then((data) => {
        if (active) setItems(data.purchases || []);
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

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/purchases', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setForm(EMPTY_FORM);
      setShowCreateModal(false);
      await loadPurchases();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateStatus(itemId, payload) {
    setError('');
    try {
      const data = await apiRequest(`/purchases/${itemId}/status`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setItems((prev) =>
        prev.map((item) => (item.id === itemId ? data.purchase : item))
      );
      setTrackingModalItem(null);
    } catch (err) {
      setError(err.message);
    }
  }

  function openTrackingModal(item, targetStatus) {
    setTrackingModalItem(item);
    setTrackingForm({
      status: targetStatus,
      tracking_note: item.tracking_note || '',
      expected_delivery: item.expected_delivery || '',
      rejection_reason: item.rejection_reason || '',
    });
  }

  async function handleDelete(itemId) {
    setError('');
    try {
      await apiRequest(`/purchases/${itemId}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((item) => item.id !== itemId));
    } catch (err) {
      setError(err.message);
    }
  }

  const query = searchQuery.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (activeTab !== 'All' && item.status !== activeTab) return false;
    if (!query) return true;
    return (
      item.item_name.toLowerCase().includes(query) ||
      (item.requested_by_name || '').toLowerCase().includes(query) ||
      (item.notes || '').toLowerCase().includes(query)
    );
  });

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">PURCHASE REQUEST BOARD</div>
          <h2 className="module-banner-title">Purchase Requests</h2>
          <p className="module-banner-sub">
            Submit product links, approve or reject family requests, update
            order status, and track deliveries in one place.
          </p>
        </div>
        <div className="module-banner-actions">
          <button
            type="button"
            className="btn-dark"
            onClick={() => setShowCreateModal(true)}
          >
            + New Purchase Request
          </button>
        </div>
      </section>

      {error && <div className="alert-box alert-box--error">{error}</div>}

      <div className="module-stats">
        <div className="module-stat-card">
          <div className="module-stat-label">Requested</div>
          <div className="module-stat-value">
            {items.filter((i) => i.status === 'Requested').length}
          </div>
        </div>
        <div className="module-stat-card">
          <div className="module-stat-label">Approved</div>
          <div className="module-stat-value">
            {items.filter((i) => i.status === 'Approved').length}
          </div>
        </div>
        <div className="module-stat-card">
          <div className="module-stat-label">Ordered (In Transit)</div>
          <div className="module-stat-value">
            {items.filter((i) => i.status === 'Ordered').length}
          </div>
        </div>
        <div className="module-stat-card">
          <div className="module-stat-label">Delivered</div>
          <div className="module-stat-value">
            {items.filter((i) => i.status === 'Delivered').length}
          </div>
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
      </div>

      {loading ? (
        <div className="card">Loading purchase requests...</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <h3>No purchase requests found</h3>
          <p>
            Submit an item with a product link and track it from request to
            delivery.
          </p>
          <button
            type="button"
            className="btn-dark"
            onClick={() => setShowCreateModal(true)}
          >
            + New Purchase Request
          </button>
        </div>
      ) : (
        <div className="cards-grid-2">
          {filtered.map((item) => {
            const currentIdx = WORKFLOW_STEPS.indexOf(item.status);
            return (
              <article key={item.id} className="item-card">
                <div className="item-card-head">
                  <div>
                    <h3 className="item-card-title">{item.item_name}</h3>
                    <div className="item-card-sub">
                      Requested by {item.requested_by_name} · Qty {item.quantity}
                      {item.estimated_price != null
                        ? ` · ₹${Number(item.estimated_price).toLocaleString()}`
                        : ''}
                    </div>
                  </div>
                  <span
                    className={`status-badge ${
                      STATUS_BADGE[item.status] || 'status-badge--purple'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                {item.status !== 'Rejected' ? (
                  <div className="purchase-stepper">
                    {WORKFLOW_STEPS.map((step, idx) => {
                      const cls =
                        idx < currentIdx
                          ? 'step-pill step-pill--done'
                          : idx === currentIdx
                          ? 'step-pill step-pill--current'
                          : 'step-pill';
                      return (
                        <div key={step} className={cls}>
                          {step}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="alert-box alert-box--error" style={{ marginBottom: 0 }}>
                    Rejected{item.reviewed_by_name ? ` by ${item.reviewed_by_name}` : ''}
                    {item.rejection_reason ? `: ${item.rejection_reason}` : ''}
                  </div>
                )}

                <div className="detail-grid">
                  <div>
                    <div className="detail-label">Priority</div>
                    <div className="detail-value">{item.priority}</div>
                  </div>
                  <div>
                    <div className="detail-label">Expected Delivery</div>
                    <div className="detail-value">
                      {item.expected_delivery || 'Not scheduled'}
                    </div>
                  </div>
                  {item.product_url && (
                    <div style={{ gridColumn: 'span 2' }}>
                      <div className="detail-label">Product Link</div>
                      <a
                        href={item.product_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-link"
                        style={{ wordBreak: 'break-all' }}
                      >
                        {item.product_url}
                      </a>
                    </div>
                  )}
                  {(item.notes || item.tracking_note) && (
                    <div style={{ gridColumn: 'span 2' }}>
                      <div className="detail-label">
                        {item.tracking_note ? 'Delivery Tracking' : 'Notes'}
                      </div>
                      <div className="detail-value">
                        {item.tracking_note || item.notes}
                      </div>
                    </div>
                  )}
                </div>

                <div className="card-actions">
                  {isAdmin && item.status === 'Requested' && (
                    <>
                      <button
                        type="button"
                        className="btn-success-soft"
                        onClick={() =>
                          updateStatus(item.id, { status: 'Approved' })
                        }
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn-danger-soft"
                        onClick={() => openTrackingModal(item, 'Rejected')}
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {isAdmin && item.status === 'Approved' && (
                    <button
                      type="button"
                      className="btn-dark"
                      onClick={() => openTrackingModal(item, 'Ordered')}
                    >
                      Mark Ordered
                    </button>
                  )}

                  {isAdmin && item.status === 'Ordered' && (
                    <>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => openTrackingModal(item, 'Ordered')}
                      >
                        Update Tracking
                      </button>
                      <button
                        type="button"
                        className="btn-success-soft"
                        onClick={() =>
                          updateStatus(item.id, { status: 'Delivered' })
                        }
                      >
                        Mark Delivered
                      </button>
                    </>
                  )}

                  {(isAdmin ||
                    (Number(item.requested_by) === Number(user?.id) &&
                      item.status === 'Requested')) && (
                    <button
                      type="button"
                      className="btn-danger-soft"
                      onClick={() => handleDelete(item.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowCreateModal(false)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>New Purchase Request</h3>
              <button type="button" onClick={() => setShowCreateModal(false)}>
                ✕
              </button>
            </div>

            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label className="form-label">Item Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Air purifier HEPA filter"
                  value={form.item_name}
                  onChange={(e) =>
                    setForm({ ...form, item_name: e.target.value })
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Product URL (Amazon, Flipkart, etc.)</label>
                <input
                  type="url"
                  className="form-input"
                  placeholder="https://..."
                  value={form.product_url}
                  onChange={(e) =>
                    setForm({ ...form, product_url: e.target.value })
                  }
                />
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Estimated Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-input"
                    placeholder="1499"
                    value={form.estimated_price}
                    onChange={(e) =>
                      setForm({ ...form, estimated_price: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={form.quantity}
                    onChange={(e) =>
                      setForm({ ...form, quantity: e.target.value })
                    }
                  />
                </div>
              </div>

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
                <label className="form-label">Notes</label>
                <textarea
                  rows={2}
                  className="form-textarea"
                  placeholder="Preferred brand, size, or reason"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-dark">
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {trackingModalItem && (
        <div
          className="modal-backdrop"
          onClick={() => setTrackingModalItem(null)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {trackingForm.status === 'Rejected'
                  ? 'Reject Request'
                  : 'Order & Delivery Tracking'}
              </h3>
              <button
                type="button"
                onClick={() => setTrackingModalItem(null)}
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateStatus(trackingModalItem.id, trackingForm);
              }}
            >
              {trackingForm.status === 'Rejected' ? (
                <div className="form-group">
                  <label className="form-label">Reason for Rejection</label>
                  <textarea
                    rows={3}
                    className="form-textarea"
                    placeholder="e.g. Already bought at local store"
                    value={trackingForm.rejection_reason}
                    onChange={(e) =>
                      setTrackingForm({
                        ...trackingForm,
                        rejection_reason: e.target.value,
                      })
                    }
                  />
                </div>
              ) : (
                <>
                  <div className="form-group">
                    <label className="form-label">Expected Delivery Date</label>
                    <input
                      type="date"
                      className="form-input"
                      value={trackingForm.expected_delivery}
                      onChange={(e) =>
                        setTrackingForm({
                          ...trackingForm,
                          expected_delivery: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">
                      Tracking Note / Courier Details
                    </label>
                    <textarea
                      rows={3}
                      className="form-textarea"
                      placeholder="e.g. Ordered via Amazon · Tracking #AMZ-9021"
                      value={trackingForm.tracking_note}
                      onChange={(e) =>
                        setTrackingForm({
                          ...trackingForm,
                          tracking_note: e.target.value,
                        })
                      }
                    />
                  </div>
                </>
              )}

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setTrackingModalItem(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-dark">
                  Confirm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
