import { classNames } from '../../utils/classNames';

/** `options`: [{ value, label }]; an empty value means "all". */
export default function FilterPills({ options, value, onChange, label }) {
  return (
    <div className="filter-pills" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value || 'all'}
          type="button"
          className={classNames('filter-pill', option.value === value && 'filter-pill--active')}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
