import { useRef, useState } from 'react';
import '../styles/Auth.css';
import { apiRequest } from '../api';

export default function VerifyEmailPage({
  user,
  devCode,
  onVerified,
  onChangeEmail,
  onDevCodeUpdate,
}) {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRefs = useRef([]);

  function handleDigitChange(index, value) {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    // Handle pasted 6-digit code
    if (clean.length > 1) {
      const next = clean.slice(0, 6).split('');
      while (next.length < 6) next.push('');
      setDigits(next);
      const focusIdx = Math.min(clean.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean[0];
    setDigits(next);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index, e) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    const code = digits.join('');
    if (code.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      onVerified(data.user, data.family);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError('');
    setInfo('');
    try {
      const data = await apiRequest('/auth/resend-code', { method: 'POST' });
      if (data.dev_verification_code) {
        onDevCodeUpdate(data.dev_verification_code);
      }
      setInfo('A new 6-digit code has been sent.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="public-shell verify-email-page">
      <header className="public-topbar public-topbar--centered">
        <div className="public-brand">
          <span className="brand-name-dark">Connect</span>
          <span className="brand-name-accent">.us</span>
        </div>
      </header>

      <main className="center-page-wrap verify-email-wrap">
        <section className="center-card verify-email-card">
          <span className="pill-tag">ACCOUNT SETUP</span>
          <h1 className="auth-card-title">Verify Your Email</h1>
          <p className="auth-card-sub" style={{ marginBottom: '10px' }}>
            We sent a 6-digit verification code to:
            <br />
            <strong style={{ color: 'var(--text-primary)' }}>
              {user?.email}
            </strong>
          </p>

          <button
            type="button"
            className="text-link"
            style={{ marginBottom: '18px', display: 'inline-block' }}
            onClick={onChangeEmail}
          >
            Change Email
          </button>

          {devCode && (
            <div className="alert-box alert-box--info">
              Dev verification code: <strong>{devCode}</strong>
            </div>
          )}
          {error && <div className="alert-box alert-box--error">{error}</div>}
          {info && <div className="alert-box alert-box--info">{info}</div>}

          <form onSubmit={handleVerify}>
            <label className="form-label">Verification code</label>
            <div className="otp-row verify-email-otp-row">
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  className="otp-box verify-email-otp-box"
                  value={digit}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                />
              ))}
            </div>

            <button type="submit" className="btn-dark-full" disabled={loading}>
              {loading ? 'Verifying...' : 'Verify'}
            </button>
          </form>

          <p className="auth-footer-switch">
            Didn&apos;t get a code?{' '}
            <button type="button" className="text-link" onClick={handleResend}>
              Resend Code
            </button>
          </p>
        </section>
      </main>
    </div>
  );
}
