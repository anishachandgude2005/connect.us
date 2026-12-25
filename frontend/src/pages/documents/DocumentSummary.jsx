import Skeleton from '../../components/ui/Skeleton';
import { EXPIRY_STATUS, EXPIRY_WARNING_DAYS } from '../../constants/documents';

const SUMMARY_CARDS = [
  { key: 'total', label: 'All documents' },
  { key: EXPIRY_STATUS.valid, label: 'Valid' },
  { key: EXPIRY_STATUS.expiringSoon, label: `Expiring within ${EXPIRY_WARNING_DAYS} days` },
  { key: EXPIRY_STATUS.expired, label: 'Expired' },
];

/** Counts for the whole family; they ignore the table's search and filters. */
export default function DocumentSummary({ summary, isLoading }) {
  return (
    <div className="module-stats" aria-busy={isLoading}>
      {SUMMARY_CARDS.map(({ key, label }) => (
        <div key={key} className="module-stat-card">
          <div className="module-stat-label">{label}</div>
          {isLoading ? (
            <Skeleton width={40} height={24} />
          ) : (
            <div className="module-stat-value">{summary?.[key] ?? '—'}</div>
          )}
        </div>
      ))}
    </div>
  );
}
