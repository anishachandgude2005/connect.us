import FormField from './FormField';
import { formControlClassName } from './formControl';

/**
 * A text-like input. With `label` it renders as a full form field (see FormField).
 * `size`: medium or small; `fullWidth` (default true); `endAdornment` sits inside the right edge.
 */
export default function Input({
  id,
  label,
  required,
  optional,
  hint,
  size,
  fullWidth,
  endAdornment,
  className,
  ...rest
}) {
  return (
    <FormField id={id} label={label} required={required} optional={optional} hint={hint}>
      {(fieldProps) => {
        const input = (
          <input
            className={formControlClassName('form-input', { size, fullWidth, className })}
            required={required}
            {...fieldProps}
            {...rest}
          />
        );
        if (!endAdornment) return input;
        return (
          <div className="input-with-adornment">
            {input}
            {endAdornment}
          </div>
        );
      }}
    </FormField>
  );
}
