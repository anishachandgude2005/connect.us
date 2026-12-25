import { useState } from 'react';
import '../styles/Auth.css';
import { apiRequest } from '../api';
import { HomeIcon } from '../components/Icons';
import { FamilyCouchIllustration } from '../components/Illustrations';

export default function FamilySetupPage({
  onFamilyCreated,
  onFamilyJoined,
  onBack,
  onLogout,
}) {
  const [familyName, setFamilyName] = useState('');
  const [city, setCity] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [relation, setRelation] = useState('');
  const [error, setError] = useState('');
  const [loadingCreate, setLoadingCreate] = useState(false);
  const [loadingJoin, setLoadingJoin] = useState(false);

  async function handleCreateFamily(e) {
    e.preventDefault();
    setError('');
    if (!familyName.trim()) {
      setError('Please enter a family name.');
      return;
    }

    setLoadingCreate(true);
    try {
      const data = await apiRequest('/family/create', {
        method: 'POST',
        body: JSON.stringify({
          name: familyName.trim(),
          city: city.trim(),
        }),
      });
      onFamilyCreated(data.family);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingCreate(false);
    }
  }

  async function handleJoinFamily(e) {
    e.preventDefault();
    setError('');
    if (!inviteCode.trim()) {
      setError('Please enter an invitation code.');
      return;
    }

    setLoadingJoin(true);
    try {
      const data = await apiRequest('/family/join', {
        method: 'POST',
        body: JSON.stringify({
          invite_code: inviteCode.trim(),
          relation: relation.trim(),
        }),
      });
      onFamilyJoined(data.family);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingJoin(false);
    }
  }

  return (
    <div className="public-shell">
      <header className="public-topbar">
        <div className="public-brand">
          <span className="brand-name-dark">Connect</span>
          <span className="brand-name-accent">.us</span>
        </div>

        <div className="public-nav-actions">
          <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
            Your account is ready
          </span>
          <span className="pill-tag" style={{ marginBottom: 0 }}>
            Family setup
          </span>
          <button
            type="button"
            className="text-link"
            onClick={onLogout}
          >
            Log out
          </button>
        </div>
      </header>

      <main className="family-setup-wrap">
        <button
          type="button"
          className="public-nav-btn-outline family-setup-back"
          onClick={onBack}
          aria-label="Back to email verification"
        >
          &larr; Back
        </button>

        <div className="family-setup-hero">
          <div>
            <span className="pill-tag">LET&apos;S MAKE IT A FAMILY</span>
            <h1>Together starts here.</h1>
            <p>
              Create your family&apos;s space or join an existing one. Shared
              plans and everyday moments, all in one place.
            </p>
          </div>
          <FamilyCouchIllustration />
        </div>

        {error && <div className="alert-box alert-box--error">{error}</div>}

        <div className="setup-cards-grid">
          <form className="setup-option-card" onSubmit={handleCreateFamily}>
            <div>
              <div className="setup-icon-badge">
                <HomeIcon size={20} />
              </div>
              <h2>Create a Family</h2>
              <p className="setup-option-sub">
                A fresh start for your shared plans. Create a space and invite
                your people.
              </p>

              <div className="form-group">
                <label className="form-label" htmlFor="setup-family-name">
                  Family name
                </label>
                <input
                  id="setup-family-name"
                  type="text"
                  className="form-input"
                  placeholder="e.g. The Sharma Family"
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  required
                />
                <span className="field-hint">
                  Choose a name that feels like home.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="setup-family-city">
                  City / Location (optional)
                </label>
                <input
                  id="setup-family-city"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Pune"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn-dark-full"
              disabled={loadingCreate}
            >
              {loadingCreate ? 'Creating family...' : 'Create family'}
            </button>
          </form>

          <form className="setup-option-card" onSubmit={handleJoinFamily}>
            <div>
              <div className="setup-icon-badge">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
              </div>
              <h2>Join a Family</h2>
              <p className="setup-option-sub">
                Already have an invitation? Your family&apos;s space is waiting
                for you.
              </p>

              <div className="form-group">
                <label className="form-label" htmlFor="setup-invite-code">
                  Invitation code
                </label>
                <input
                  id="setup-invite-code"
                  type="text"
                  className="form-input"
                  placeholder="Enter your invitation code (e.g. FAM-8X2K9A)"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  required
                />
                <span className="field-hint">
                  Ask a family member for your code.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="setup-relation">
                  Your relation (optional)
                </label>
                <input
                  id="setup-relation"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Parent, Sibling, Spouse"
                  value={relation}
                  onChange={(e) => setRelation(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className={inviteCode.trim() ? 'btn-dark-full' : 'btn-soft-full'}
              disabled={loadingJoin}
            >
              {loadingJoin ? 'Joining family...' : 'Join family'}
            </button>
          </form>
        </div>

        <p
          style={{
            textAlign: 'center',
            marginTop: '34px',
            fontSize: '13px',
            color: 'var(--text-muted)',
          }}
        >
          One family space. More moments together.
        </p>
      </main>

      <footer className="public-footer">
        <span>© 2026 Connect.us. Made for life together.</span>
        <div className="public-footer-links">
          <span>Privacy</span>
          <span>Terms</span>
          <span>Help</span>
        </div>
      </footer>
    </div>
  );
}
