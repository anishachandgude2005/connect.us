import FormField from './FormField';
import { formControlClassName } from './formControl';

/** A multi-line text input. With `label` it renders as a full form field (see FormField). */
export default function Textarea({ id, label, required, optional, hint, rows = 3, className, ...rest }) {
  return (
    <FormField id={id} label={label} required={required} optional={optional} hint={hint}>
      {(fieldProps) => (
        <textarea
          rows={rows}
          className={formControlClassName('form-textarea', { className })}
          required={required}
          {...fieldProps}
          {...rest}
        />
      )}
    </FormField>
  );
}
