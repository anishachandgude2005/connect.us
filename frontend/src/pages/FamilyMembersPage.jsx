import { useEffect, useState } from 'react';
import '../styles/Modules.css';
import { apiRequest } from '../api';

const EMPTY_MEMBER = {
  full_name: '',
  role: 'Member',
  relation: '',
  phone: '',
  date_of_birth: '',
};

export default function FamilyMembersPage({
  searchQuery = '',
  onFamilyUpdated,
  user,
}) {
  const isAdmin = user?.role === 'Family admin';
  const [family, setFamily] = useState(null);
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const [showMemberModal, setShowMemberModal] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [memberForm, setMemberForm] = useState(EMPTY_MEMBER);

  const [showFamilyModal, setShowFamilyModal] = useState(false);
  const [familyForm, setFamilyForm] = useState({ name: '', city: '', description: '' });

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteNotice, setInviteNotice] = useState('');

  async function fetchFamilyData() {
    const data = await apiRequest('/family');
    setFamily(data.family);
    setMembers(data.members || []);
    setInvitations(data.invitations || []);
    if (data.family) {
      setFamilyForm({
        name: data.family.name || '',
        city: data.family.city || '',
        description: data.family.description || '',
      });
    }
  }

  async function loadFamily() {
    setLoading(true);
    setError('');
    try {
      await fetchFamilyData();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    apiRequest('/family')
      .then((data) => {
        if (!active) return;
        setFamily(data.family);
        setMembers(data.members || []);
        setInvitations(data.invitations || []);
        if (data.family) {
          setFamilyForm({
            name: data.family.name || '',
            city: data.family.city || '',
            description: data.family.description || '',
          });
        }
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

  function openEditMember(member) {
    setEditingMemberId(member.id);
    setMemberForm({
      full_name: member.full_name || '',
      role: member.role || 'Member',
      relation: member.relation || '',
      phone: member.phone || '',
      date_of_birth: member.date_of_birth || '',
    });
    setShowMemberModal(true);
  }

  async function handleSaveMember(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest(`/family/members/${editingMemberId}`, {
        method: 'PUT',
        body: JSON.stringify(
          isAdmin
            ? Number(editingMemberId) === Number(user?.id)
              ? { ...memberForm, role: undefined }
              : memberForm
            : {
                full_name: memberForm.full_name,
                relation: memberForm.relation,
                phone: memberForm.phone,
                date_of_birth: memberForm.date_of_birth,
              }
        ),
      });
      setShowMemberModal(false);
      await loadFamily();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRemoveMember(member) {
    if (!window.confirm(`Remove ${member.full_name} from this family?`)) return;
    setError('');
    try {
      await apiRequest(`/family/members/${member.id}`, { method: 'DELETE' });
      await loadFamily();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveFamily(e) {
    e.preventDefault();
    setError('');
    try {
      const data = await apiRequest('/family', {
        method: 'PUT',
        body: JSON.stringify(familyForm),
      });
      setFamily(data.family);
      onFamilyUpdated?.(data.family);
      setShowFamilyModal(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSendInvite(e) {
    e.preventDefault();
    setError('');
    setInviteNotice('');
    if (!inviteEmail.trim()) return;
    try {
      const data = await apiRequest('/family/invite', {
        method: 'POST',
        body: JSON.stringify({ emails: [inviteEmail.trim()] }),
      });
      setInvitations(data.invitations || []);
      setInviteEmail('');
      setInviteNotice('Invitation recorded. Share the invite code so they can join.');
    } catch (err) {
      setError(err.message);
    }
  }

  function handleCopyCode() {
    if (!family?.invite_code) return;
    navigator.clipboard?.writeText(family.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const query = searchQuery.trim().toLowerCase();
  const filteredMembers = query
    ? members.filter(
        (m) =>
          m.full_name.toLowerCase().includes(query) ||
          m.email.toLowerCase().includes(query) ||
          (m.relation || '').toLowerCase().includes(query)
      )
    : members;

  return (
    <div className="module-page">
      <section className="module-banner">
        <div>
          <div className="module-banner-eyebrow">FAMILY REGISTRATION &amp; DIRECTORY</div>
          <h2 className="module-banner-title">
            {family?.name || 'Family Workspace'}
          </h2>
          <p className="module-banner-sub">
            {family?.description ||
              'Manage family details, share your invitation code, and keep every household member profile up to date.'}
            {family?.city ? ` · ${family.city}` : ''}
          </p>
        </div>

        <div className="module-banner-actions">
          {isAdmin && family?.invite_code && (
            <button
              type="button"
              className="invite-code-pill"
              onClick={handleCopyCode}
              title="Copy invitation code"
            >
              <span>{family.invite_code}</span>
              <span style={{ fontSize: '11px', fontWeight: 600 }}>
                {copied ? 'Copied!' : 'Copy code'}
              </span>
            </button>
          )}
          {isAdmin && <button
            type="button"
            className="btn-secondary"
            onClick={() => setShowFamilyModal(true)}
          >
            Edit Family Info
          </button>}
        </div>
      </section>

      {error && <div className="alert-box alert-box--error">{error}</div>}
      {inviteNotice && <div className="alert-box alert-box--info">{inviteNotice}</div>}

      <div className="module-stats">
        <div className="module-stat-card">
          <div className="module-stat-label">Total Members</div>
          <div className="module-stat-value">{members.length}</div>
        </div>
        <div className="module-stat-card">
          <div className="module-stat-label">Family Admins</div>
          <div className="module-stat-value">
            {members.filter((m) => m.role === 'Family admin').length}
          </div>
        </div>
        {isAdmin && (
          <>
            <div className="module-stat-card">
              <div className="module-stat-label">Pending Invites</div>
              <div className="module-stat-value">
                {invitations.filter((inv) => inv.status === 'pending').length}
              </div>
            </div>
            <div className="module-stat-card">
              <div className="module-stat-label">Invite Code</div>
              <div className="module-stat-value" style={{ fontSize: '18px' }}>
                {family?.invite_code || '—'}
              </div>
            </div>
          </>
        )}
      </div>

      {isAdmin && <section className="card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 700 }}>
              Quick Email Invite
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Invite another family member and share your code{' '}
              <strong>{family?.invite_code}</strong>.
            </p>
          </div>
          <form
            onSubmit={handleSendInvite}
            style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
          >
            <input
              type="email"
              className="form-input"
              style={{ width: '250px' }}
              placeholder="member@example.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
            />
            <button type="submit" className="btn-dark">
              Send Invite
            </button>
          </form>
        </div>

        {invitations.length > 0 && (
          <div className="invite-chip-list" style={{ marginTop: '14px', marginBottom: 0 }}>
            {invitations.map((inv) => (
              <span key={inv.id} className="invite-chip">
                {inv.email} · {inv.status}
              </span>
            ))}
          </div>
        )}
      </section>}

      {loading ? (
        <div className="card">Loading family members...</div>
      ) : filteredMembers.length === 0 ? (
        <div className="empty-state">
          <h3>No family members found</h3>
          <p>Send an invitation or adjust your search query.</p>
        </div>
      ) : (
        <div className="cards-grid-3">
          {filteredMembers.map((member) => (
            <article key={member.id} className="item-card">
              <div className="item-card-head">
                <div>
                  <h3 className="item-card-title">{member.full_name}</h3>
                  <div className="item-card-sub">{member.email}</div>
                </div>
                <span className="status-badge status-badge--purple">
                  {member.role}
                </span>
              </div>

              <div className="detail-grid">
                <div>
                  <div className="detail-label">Relation</div>
                  <div className="detail-value">{member.relation || 'Not set'}</div>
                </div>
                <div>
                  <div className="detail-label">Phone</div>
                  <div className="detail-value">{member.phone || 'Not set'}</div>
                </div>
                <div>
                  <div className="detail-label">Birthday</div>
                  <div className="detail-value">
                    {member.date_of_birth || 'Not set'}
                  </div>
                </div>
                <div>
                  <div className="detail-label">Account</div>
                  <div className="detail-value">
                    {member.is_verified ? 'Verified' : 'Pending'}
                  </div>
                </div>
              </div>

              {(isAdmin || Number(member.id) === Number(user?.id)) && (
                <div className="card-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => openEditMember(member)}
                  >
                    {isAdmin ? 'Edit Details' : 'Edit My Profile'}
                  </button>
                  {isAdmin && Number(member.id) !== Number(user?.id) && (
                    <button
                      type="button"
                      className="btn-danger-soft"
                      onClick={() => handleRemoveMember(member)}
                    >
                      Remove from Family
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {showMemberModal && (
        <div className="modal-backdrop" onClick={() => setShowMemberModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{isAdmin ? 'Edit Family Member' : 'Edit My Profile'}</h3>
              <button type="button" onClick={() => setShowMemberModal(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveMember}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={memberForm.full_name}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, full_name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="form-grid-2">
                {isAdmin && Number(editingMemberId) !== Number(user?.id) && <div className="form-group">
                  <label className="form-label">Role</label>
                  <select
                    className="form-select"
                    value={memberForm.role}
                    onChange={(e) =>
                      setMemberForm({ ...memberForm, role: e.target.value })
                    }
                  >
                    <option value="Family admin">Family admin</option>
                    <option value="Member">Member</option>
                  </select>
                </div>}
                <div className="form-group">
                  <label className="form-label">Relation</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Father, Daughter"
                    value={memberForm.relation}
                    onChange={(e) =>
                      setMemberForm({ ...memberForm, relation: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="+91 98765 43210"
                    value={memberForm.phone}
                    onChange={(e) =>
                      setMemberForm({ ...memberForm, phone: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Date of Birth</label>
                  <input
                    type="date"
                    className="form-input"
                    value={memberForm.date_of_birth}
                    onChange={(e) =>
                      setMemberForm({
                        ...memberForm,
                        date_of_birth: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowMemberModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-dark">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAdmin && showFamilyModal && (
        <div className="modal-backdrop" onClick={() => setShowFamilyModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Update Family Details</h3>
              <button type="button" onClick={() => setShowFamilyModal(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveFamily}>
              <div className="form-group">
                <label className="form-label">Family Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={familyForm.name}
                  onChange={(e) =>
                    setFamilyForm({ ...familyForm, name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">City</label>
                <input
                  type="text"
                  className="form-input"
                  value={familyForm.city}
                  onChange={(e) =>
                    setFamilyForm({ ...familyForm, city: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label className="form-label">Household Notes / Description</label>
                <textarea
                  rows={3}
                  className="form-textarea"
                  value={familyForm.description}
                  onChange={(e) =>
                    setFamilyForm({ ...familyForm, description: e.target.value })
                  }
                />
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowFamilyModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-dark">
                  Save Details
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
