import { classNames } from '../../utils/classNames';
import FormField from './FormField';

/** A checkbox with its label beside it; `hint` adds a note underneath. */
export default function Checkbox({ id, label, hint, className, ...rest }) {
  return (
    <FormField id={id} hint={hint}>
      {(fieldProps) => (
        <label className={classNames('checkbox-label', className)}>
          <input type="checkbox" {...fieldProps} {...rest} />
          {label}
        </label>
      )}
    </FormField>
  );
}
