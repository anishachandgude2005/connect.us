import { classNames } from '../../utils/classNames';

// Icons follow the button's text size.
const ICON_SIZE = { small: 14, medium: 16, large: 18 };

/**
 * The app's one button.
 * - `variant`: contained (the main action), outlined, soft (a quieter coloured action) or text.
 * - `color`: primary, neutral, danger, success, or inverse (for dark purple surfaces).
 * - `size`: small, medium or large. `fullWidth` fills its container.
 * - `startIcon` / `endIcon` take an icon component; a spinner replaces the start icon while `loading`.
 * - `as` renders another element with the same styling, such as a router Link.
 */
export default function Button({
  variant = 'contained',
  color = 'primary',
  size = 'medium',
  fullWidth = false,
  loading = false,
  disabled = false,
  startIcon: StartIcon,
  endIcon: EndIcon,
  as: Component = 'button',
  type = 'button',
  className,
  children,
  ...rest
}) {
  const isNativeButton = Component === 'button';
  const iconSize = ICON_SIZE[size];

  return (
    <Component
      type={isNativeButton ? type : undefined}
      disabled={isNativeButton ? disabled || loading : undefined}
      className={classNames(
        'btn',
        `btn--${variant}`,
        `btn--${color}`,
        `btn--${size}`,
        fullWidth && 'btn--full-width',
        className,
      )}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="spinner" aria-hidden="true" /> : StartIcon && <StartIcon size={iconSize} />}
      {children}
      {EndIcon && <EndIcon size={iconSize} />}
    </Component>
  );
}
