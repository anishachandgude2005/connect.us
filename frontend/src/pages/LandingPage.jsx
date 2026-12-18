import '../styles/Auth.css';
import { BrandLogoIcon } from '../components/Icons';
import { FamilyHeroIllustration } from '../components/Illustrations';

const TOOLKIT_CARDS = [
  {
    num: '01',
    title: 'Documents',
    desc: 'Keep school forms, insurance papers, and other important files easy for everyone to find.',
    miniLabel: 'FAMILY FILES',
    miniTitle: 'School trip permission slip',
    miniTag: 'PDF',
  },
  {
    num: '02',
    title: 'Tasks',
    desc: "Assign chores and errands, set due dates, and see what's already done.",
    miniLabel: "TODAY'S TASKS",
    miniTitle: 'Pick up groceries',
    miniTag: 'Today',
  },
  {
    num: '03',
    title: 'Maintenance',
    desc: 'Track home repairs and recurring upkeep, from changing filters to booking a service.',
    miniLabel: 'HOME UPKEEP',
    miniTitle: 'Replace air filter',
    miniTag: 'Every 3 months',
  },
  {
    num: '04',
    title: 'Calendar',
    desc: 'See appointments, school events, and family plans on one shared calendar.',
    miniLabel: 'COMING UP',
    miniTitle: 'Saturday soccer practice',
    miniTag: 'Sat · 10 AM',
  },
  {
    num: '05',
    title: 'Family Coordination',
    desc: 'Share updates and make decisions together without chasing a group chat.',
    miniLabel: 'FAMILY UPDATE',
    miniTitle: 'Sunday dinner at ours?',
    miniTag: 'New',
    wide: true,
  },
];

export default function LandingPage({ onNavigate }) {
  return (
    <div className="public-shell">
      <header className="public-topbar">
        <div className="public-brand">
          <BrandLogoIcon size={32} />
          <span>
            <span className="brand-name-dark">Connect</span>
            <span className="brand-name-accent">.us</span>
          </span>
        </div>

        <nav className="public-nav-actions">
          <a href="#features" className="public-nav-link">
            Features
          </a>
          <button
            type="button"
            className="public-nav-btn-outline"
            onClick={() => onNavigate('login')}
          >
            Login
          </button>
          <button
            type="button"
            className="public-nav-btn-solid"
            onClick={() => onNavigate('signup')}
          >
            Get Started
          </button>
        </nav>
      </header>

      <section className="landing-hero">
        <div>
          <span className="pill-tag">FAMILY COORDINATION</span>
          <h1 className="landing-title">
            One Family.
            <br />
            One Connected Space.
          </h1>
          <p className="landing-subtitle">
            Keep schedules, chores, and important documents in one shared place,
            so everyone knows what&apos;s happening and what needs doing.
          </p>
          <div className="landing-cta-row">
            <button
              type="button"
              className="public-nav-btn-solid"
              onClick={() => onNavigate('signup')}
            >
              Get Started
            </button>
            <button
              type="button"
              className="public-nav-btn-outline"
              onClick={() => onNavigate('login')}
            >
              Login
            </button>
          </div>
        </div>

        <div>
          <FamilyHeroIllustration />
        </div>
      </section>

      <section id="features" className="landing-features-wrap">
        <div className="landing-features-inner">
          <div className="section-eyebrow">THE FAMILY TOOLKIT</div>
          <h2 className="section-heading">Everything in its place</h2>
          <p className="section-sub">
            Five ways to share the work and keep everyone in the loop.
          </p>

          <div className="toolkit-grid">
            {TOOLKIT_CARDS.map((card) => (
              <article
                key={card.num}
                className={`toolkit-card ${card.wide ? 'toolkit-card--wide' : ''}`}
              >
                <div>
                  <div className="toolkit-num">{card.num}</div>
                  <h3 className="toolkit-title">{card.title}</h3>
                  <p className="toolkit-desc">{card.desc}</p>
                </div>

                <div className="toolkit-mini-pill">
                  <div>
                    <span className="toolkit-mini-label">{card.miniLabel}</span>
                    <span>{card.miniTitle}</span>
                  </div>
                  <span className="toolkit-mini-tag">{card.miniTag}</span>
                </div>
              </article>
            ))}
          </div>

          <div className="landing-banner">
            <div>
              <h3>Bring your family together</h3>
              <p>
                Start with a shared space and invite your family when you&apos;re
                ready.
              </p>
            </div>
            <button
              type="button"
              className="btn-white"
              onClick={() => onNavigate('signup')}
            >
              Get Started
            </button>
          </div>
        </div>
      </section>

      <footer className="public-footer">
        <div className="public-brand" style={{ fontSize: '16px' }}>
          <span className="brand-name-dark">Connect</span>
          <span className="brand-name-accent">.us</span>
        </div>
        <span>A shared space for family life.</span>
      </footer>
    </div>
  );
}
