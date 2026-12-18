import { useState } from 'react';
import '../styles/Auth.css';
import { apiRequest } from '../api';

export default function InviteFamilyPage({ family, onFinish }) {
  const [familyName, setFamilyName] = useState(family?.name || '');
  const [emailInput, setEmailInput] = useState('');
  const [emails, setEmails] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function handleAddEmail() {
    setError('');
    const clean = emailInput.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setError('Enter a valid email address before adding.');
      return;
    }
    if (!emails.includes(clean)) {
      setEmails((prev) => [...prev, clean]);
    }
    setEmailInput('');
  }

  function handleRemoveEmail(target) {
    setEmails((prev) => prev.filter((item) => item !== target));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const pendingList = [...emails];
    if (emailInput.trim() && emailInput.includes('@')) {
      const clean = emailInput.trim().toLowerCase();
      if (!pendingList.includes(clean)) pendingList.push(clean);
    }

    if (pendingList.length === 0) {
      setError('Add at least one email address or click Skip for Now.');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest('/family/invite', {
        method: 'POST',
        body: JSON.stringify({
          family_name: familyName.trim(),
          emails: pendingList,
        }),
      });
      onFinish(data.family);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="public-shell">
      <header className="public-topbar public-topbar--centered">
        <div className="public-brand">
          <span className="brand-name-dark">Connect</span>
          <span className="brand-name-accent">.us</span>
        </div>
      </header>

      <main className="center-page-wrap">
        <section className="center-card">
          <span className="pill-tag">FAMILY SETUP</span>
          <h1 className="auth-card-title">Invite your family</h1>
          <p className="auth-card-sub">
            Send an email invitation to bring your family together on
            Connect.us.
          </p>

          {family?.invite_code && (
            <div className="alert-box alert-box--info">
              Shareable invitation code:{' '}
              <strong>{family.invite_code}</strong>
            </div>
          )}

          {error && <div className="alert-box alert-box--error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="invite-family-name">
                Family name
              </label>
              <input
                id="invite-family-name"
                type="text"
                className="form-input"
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="invite-email-input">
                Email address
              </label>
              <div className="invite-input-row">
                <input
                  id="invite-email-input"
                  type="email"
                  className="form-input"
                  placeholder="name@example.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ flexShrink: 0 }}
                  onClick={handleAddEmail}
                >
                  + Add Member
                </button>
              </div>
            </div>

            {emails.length > 0 && (
              <div className="invite-chip-list">
                {emails.map((email) => (
                  <span key={email} className="invite-chip">
                    {email}
                    <button
                      type="button"
                      onClick={() => handleRemoveEmail(email)}
                      aria-label={`Remove ${email}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <button type="submit" className="btn-dark-full" disabled={loading}>
              {loading ? 'Sending...' : 'Send Invitation'}
            </button>
          </form>

          <p className="auth-footer-switch">
            <button
              type="button"
              className="text-link"
              onClick={() => onFinish(family)}
            >
              Skip for Now
            </button>
          </p>
        </section>

        <p
          style={{
            marginTop: '18px',
            fontSize: '12.5px',
            color: 'var(--text-muted)',
          }}
        >
          You can invite more family members anytime.
        </p>
      </main>
    </div>
  );
}
