import Select from './Select';

/** A compact select in a list's filter row. `onChange` receives the chosen value; an empty value means "all". */
export default function FilterSelect({ label, options, value, onChange }) {
  return (
    <Select
      size="small"
      fullWidth={false}
      className="filter-select"
      aria-label={label}
      options={options}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
