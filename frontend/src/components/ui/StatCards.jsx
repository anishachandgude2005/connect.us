import Skeleton from './Skeleton';

/** `cards`: [{ key, label }] at module scope; `values` is the API's summary keyed the same way. */
export default function StatCards({ cards, values, isLoading }) {
  return (
    <div className="module-stats" aria-busy={isLoading}>
      {cards.map(({ key, label }) => (
        <div key={key} className="module-stat-card">
          <div className="module-stat-label">{label}</div>
          {isLoading ? (
            <Skeleton width={40} height={24} />
          ) : (
            <div className="module-stat-value">{values?.[key] ?? '—'}</div>
          )}
        </div>
      ))}
    </div>
  );
}
