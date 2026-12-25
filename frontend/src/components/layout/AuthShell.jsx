import { Link } from 'react-router';
import '../../styles/Auth.css';
import { ROUTES } from '../../constants/routes';

function Brand() {
  // One wrapper span: .public-brand is a flex container with a gap, which would split the word.
  return (
    <span>
      <span className="brand-name-dark">Connect</span>
      <span className="brand-name-accent">.us</span>
    </span>
  );
}

/** Topbar and footer shared by the sign-in, sign-up, verification and family-setup screens. */
export default function AuthShell({ actions, centered = false, showFooter = true, className = '', children }) {
  return (
    <div className={`public-shell ${className}`.trim()}>
      <header className={`public-topbar ${centered ? 'public-topbar--centered' : ''}`.trim()}>
        <Link to={ROUTES.landing} className="public-brand">
          <Brand />
        </Link>
        {actions && <div className="public-nav-actions">{actions}</div>}
      </header>

      {children}

      {showFooter && (
        <footer className="public-footer">
          <span>© 2026 Connect.us. Made for life together.</span>
          <div className="public-footer-links">
            <span>Privacy</span>
            <span>Terms</span>
            <span>Help</span>
          </div>
        </footer>
      )}
    </div>
  );
}
