import { classNames } from '../../utils/classNames';
import { ChevronRightIcon } from '../Icons';
import Skeleton from './Skeleton';

const CARD_TAG = { static: 'div', selectable: 'button' };

function cardClassName(tone, isActive) {
  return classNames('module-stat-card', `tone-${tone}`, isActive && 'module-stat-card--active');
}

/**
 * `cards`: [{ key, label, icon, tone }] at module scope; `values` is the API's summary keyed the same way.
 * `tone` (purple, info, warning, danger, success) colours the icon tile. With `onSelect`, each card is a
 * button that narrows the list to its key, and the card matching `activeKey` shows as selected.
 */
export default function StatCards({ cards, values, isLoading, activeKey, onSelect, label }) {
  const Card = CARD_TAG[onSelect ? 'selectable' : 'static'];

  return (
    <div className="module-stats" role={onSelect && 'group'} aria-label={label} aria-busy={isLoading}>
      {cards.map(({ key, label: cardLabel, icon: Icon, tone = 'purple' }) => {
        const isActive = Boolean(onSelect) && key === activeKey;
        const buttonProps = onSelect && { type: 'button', 'aria-pressed': isActive, onClick: () => onSelect(key) };
        return (
          <Card key={key} className={cardClassName(tone, isActive)} {...buttonProps}>
            {Icon && (
              <span className="module-stat-icon" aria-hidden="true">
                <Icon size={20} />
              </span>
            )}
            <span className="module-stat-text">
              <span className="module-stat-label">{cardLabel}</span>
              {isLoading ? (
                <Skeleton width={40} height={24} />
              ) : (
                <span className="module-stat-value">{values?.[key] ?? '—'}</span>
              )}
            </span>
            {onSelect && <ChevronRightIcon className="module-stat-chevron" size={16} />}
          </Card>
        );
      })}
    </div>
  );
}
