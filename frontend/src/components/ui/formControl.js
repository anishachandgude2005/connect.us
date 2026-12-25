import { classNames } from '../../utils/classNames';

const CONTROL_SIZE_CLASS = { medium: '', small: 'form-control--small' };

/** The class list shared by Input, Select and Textarea. */
export function formControlClassName(baseClass, { size = 'medium', fullWidth = true, className }) {
  return classNames(baseClass, CONTROL_SIZE_CLASS[size], !fullWidth && 'form-control--auto', className);
}

/** Select options may be plain values (shown as they are) or { value, label }. */
export function toOption(option) {
  return typeof option === 'object' ? option : { value: option, label: option };
}
