import FormField from './FormField';
import { formControlClassName, toOption } from './formControl';

/**
 * A select. With `label` it renders as a full form field (see FormField).
 * `options`: plain values or { value, label }; or pass <option> children instead.
 * `placeholder` adds a first option with an empty value. `size`: medium or small; `fullWidth` (default true).
 */
export default function Select({
  id,
  label,
  required,
  optional,
  hint,
  size,
  fullWidth,
  options,
  placeholder,
  className,
  children,
  ...rest
}) {
  return (
    <FormField id={id} label={label} required={required} optional={optional} hint={hint}>
      {(fieldProps) => (
        <select
          className={formControlClassName('form-select', { size, fullWidth, className })}
          required={required}
          {...fieldProps}
          {...rest}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options
            ? options.map(toOption).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))
            : children}
        </select>
      )}
    </FormField>
  );
}
