import { useEffect, useState } from 'react';
import '../styles/Modules.css';
import { apiRequest } from '../api';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const EMPTY_PROFILE = {
  member_name: '',
  relation: '',
  blood_group: 'O+',
  allergies: '',
  medications: '',
  medical_conditions: '',
  emergency_contact_name: '',
  emergency_contact_relation: '',
  emergency_contact_phone: '',
};

export default function EmergencyProfilesPage({ searchQuery = '', user }) {
  const isAdmin = user?.role === 'Family admin';
  const [profiles, setProfiles] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PROFILE);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [iceRes, famRes] = await Promise.all([
        apiRequest('/emergency'),
        apiRequest('/family'),
      ]);
      setProfiles(iceRes.profiles || []);
      setMembers(famRes.members || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([apiRequest('/emergency'), apiRequest('/family')])
      .then(([iceRes, famRes]) => {
        if (!active) return;
        setProfiles(iceRes.profiles || []);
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

  function openAddModal() {
    setEditingId(null);
    setForm(
      isAdmin
        ? EMPTY_PROFILE
        : {
            ...EMPTY_PROFILE,
            member_name: user?.full_name || '',
            relation: user?.relation || '',
            user_id: user?.id,
          }
    );
    setShowModal(true);
  }

  function openEditModal(profile) {
    setEditingId(profile.id);
    setForm({
      member_name: profile.member_name || '',
      relation: profile.relation || '',
      blood_group: profile.blood_group || 'O+',
      allergies: profile.allergies || '',
      medications: profile.medications || '',
      medical_conditions: profile.medical_conditions || '',
      emergency_contact_name: profile.emergency_contact_name || '',
      emergency_contact_relation: profile.emergency_contact_relation || '',
      emergency_contact_phone: profile.emergency_contact_phone || '',
    });
    setShowModal(true);
  }

  function handleMemberPick(memberId) {
    const picked = members.find((m) => String(m.id) === String(memberId));
    if (!picked) return;
    setForm((prev) => ({
      ...prev,
      user_id: picked.id,
      member_name: picked.full_name,
      relation: picked.relation || prev.relation,
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await apiRequest(`/emergency/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiRequest('/emergency', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setShowModal(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    setError('');
    try {
      await apiRequest(`/emergency/${id}`, { method: 'DELETE' });
      setProfiles((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  const query = searchQuery.trim().toLowerCase();
  const hasOwnProfile = profiles.some(
    (profile) => Number(profile.user_id) === Number(user?.id)
  );
  const canAddProfile = isAdmin || !hasOwnProfile;
  const filtered = query
    ? profiles.filter(
        (p) =>
          p.member_name.toLowerCase().includes(query) ||
          p.blood_group.toLowerCase().includes(query) ||
          (p.allergies || '').toLowerCase().includes(query) ||
          (p.medications || '').toLowerCase().includes(query) ||
          p.emergency_contact_name.toLowerCase().includes(query)
      )
    : profiles;

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">IN CASE OF EMERGENCY (ICE HUB)</div>
          <h2 className="module-banner-title">Emergency Profiles</h2>
          <p className="module-banner-sub">
            Instant access to blood groups, allergies, regular medications, and
            emergency contacts for every member of your household.
          </p>
        </div>

        <div className="module-banner-actions">
          {canAddProfile && (
            <button type="button" className="btn-dark" onClick={openAddModal}>
              + Add Emergency Profile
            </button>
          )}
        </div>
      </section>

      {error && <div className="alert-box alert-box--error">{error}</div>}

      <div className="module-stats">
        <div className="module-stat-card">
          <div className="module-stat-label">Profiles Saved</div>
          <div className="module-stat-value">{profiles.length}</div>
        </div>
        <div className="module-stat-card">
          <div className="module-stat-label">With Known Allergies</div>
          <div className="module-stat-value">
            {
              profiles.filter(
                (p) => p.allergies && p.allergies.toLowerCase() !== 'none'
              ).length
            }
          </div>
        </div>
        <div className="module-stat-card">
          <div className="module-stat-label">Active Medications</div>
          <div className="module-stat-value">
            {
              profiles.filter(
                (p) => p.medications && p.medications.toLowerCase() !== 'none'
              ).length
            }
          </div>
        </div>
        <div className="module-stat-card">
          <div className="module-stat-label">Family Members</div>
          <div className="module-stat-value">{members.length}</div>
        </div>
      </div>

      {loading ? (
        <div className="card">Loading emergency profiles...</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <h3>No emergency profiles yet</h3>
          <p>
            Save blood groups, allergies, medications, and ICE contacts so your
            family can reach critical info in seconds.
          </p>
          {canAddProfile && (
            <button type="button" className="btn-dark" onClick={openAddModal}>
              + Add Emergency Profile
            </button>
          )}
        </div>
      ) : (
        <div className="cards-grid-3">
          {filtered.map((profile) => (
            <article key={profile.id} className="item-card">
              <div className="item-card-head">
                <div>
                  <h3 className="item-card-title">{profile.member_name}</h3>
                  <div className="item-card-sub">
                    {profile.relation || 'Family member'}
                  </div>
                </div>
                <span className="blood-badge">{profile.blood_group}</span>
              </div>

              <div className="detail-grid">
                <div>
                  <div className="detail-label">Allergies</div>
                  <div className="detail-value">
                    {profile.allergies || 'None reported'}
                  </div>
                </div>
                <div>
                  <div className="detail-label">Medications</div>
                  <div className="detail-value">
                    {profile.medications || 'None'}
                  </div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <div className="detail-label">Medical Notes</div>
                  <div className="detail-value">
                    {profile.medical_conditions || 'No special conditions noted'}
                  </div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <div className="detail-label">Emergency Contact</div>
                  <div className="detail-value">
                    <strong>{profile.emergency_contact_name}</strong>
                    {profile.emergency_contact_relation
                      ? ` (${profile.emergency_contact_relation})`
                      : ''}{' '}
                    ·{' '}
                    <a
                      href={`tel:${profile.emergency_contact_phone}`}
                      className="text-link"
                    >
                      {profile.emergency_contact_phone}
                    </a>
                  </div>
                </div>
              </div>

              {(isAdmin || Number(profile.user_id) === Number(user?.id)) && (
                <div className="card-actions">
                  <button
                  type="button"
                  className="btn-danger-soft"
                  onClick={() => handleDelete(profile.id)}
                  >
                    Delete
                  </button>
                  <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => openEditModal(profile)}
                  >
                    Edit Profile
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {editingId ? 'Edit Emergency Profile' : 'Add Emergency Profile'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)}>
                ✕
              </button>
            </div>

            <form onSubmit={handleSave}>
              {isAdmin && !editingId && members.length > 0 && (
                <div className="form-group">
                  <label className="form-label">Quick-fill from family member</label>
                  <select
                    className="form-select"
                    defaultValue=""
                    onChange={(e) => handleMemberPick(e.target.value)}
                  >
                    <option value="">Select member (optional)</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Member Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.member_name}
                    onChange={(e) =>
                      setForm({ ...form, member_name: e.target.value })
                    }
                    disabled={!isAdmin}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Blood Group</label>
                  <select
                    className="form-select"
                    value={form.blood_group}
                    onChange={(e) =>
                      setForm({ ...form, blood_group: e.target.value })
                    }
                    required
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Relation</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Daughter, Father, Self"
                  value={form.relation}
                  onChange={(e) => setForm({ ...form, relation: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Allergies</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Peanuts, Penicillin (or None)"
                  value={form.allergies}
                  onChange={(e) =>
                    setForm({ ...form, allergies: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label">Regular Medications</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Albuterol inhaler, Vitamin D"
                  value={form.medications}
                  onChange={(e) =>
                    setForm({ ...form, medications: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label">Medical Conditions / Notes</label>
                <textarea
                  rows={2}
                  className="form-textarea"
                  placeholder="e.g. Mild asthma, prefers City General Hospital"
                  value={form.medical_conditions}
                  onChange={(e) =>
                    setForm({ ...form, medical_conditions: e.target.value })
                  }
                />
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Emergency Contact Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Dr. Mehta or Rohan"
                    value={form.emergency_contact_name}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        emergency_contact_name: e.target.value,
                      })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Relation</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Father, Family Doctor"
                    value={form.emergency_contact_relation}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        emergency_contact_relation: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Emergency Contact Phone</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="+91 98765 43210"
                  value={form.emergency_contact_phone}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      emergency_contact_phone: e.target.value,
                    })
                  }
                  required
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
                <button type="submit" className="btn-dark">
                  {editingId ? 'Save Changes' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
