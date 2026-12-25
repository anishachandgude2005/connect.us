export default function Badge({ variant = 'purple', children }) {
  return <span className={`status-badge status-badge--${variant}`}>{children}</span>;
}
