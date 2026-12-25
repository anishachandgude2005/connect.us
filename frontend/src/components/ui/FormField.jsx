import { useId } from 'react';
import { classNames } from '../../utils/classNames';
import RequiredMark from './RequiredMark';

/**
 * A form control with its label, required or optional marker, and hint.
 * `children(fieldProps)` renders the control: spread `fieldProps` onto it so the label and hint point at it.
 * With neither a label nor a hint, only the control renders, and it needs its own aria-label.
 */
export default function FormField({ id, label, required = false, optional = false, hint, className, children }) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const control = children({ id: fieldId, 'aria-describedby': hintId });

  if (!label && !hint) return control;

  return (
    <div className={classNames('form-group', className)}>
      {label && (
        <label className="form-label" htmlFor={fieldId}>
          {label}
          {required && (
            <>
              {' '}
              <RequiredMark />
            </>
          )}
          {optional && (
            <>
              {' '}
              <span className="muted-text">(optional)</span>
            </>
          )}
        </label>
      )}
      {control}
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
    </div>
  );
}
