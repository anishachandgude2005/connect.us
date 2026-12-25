import { classNames } from '../../utils/classNames';

const ICON_BUTTON_COLOR_CLASS = { neutral: '', danger: 'icon-btn--danger' };
const ICON_BUTTON_SIZE = {
  medium: { className: '', iconSize: 16 },
  large: { className: 'icon-btn--large', iconSize: 18 },
};

/**
 * A square button showing only an icon; `label` names it for screen readers and is its tooltip.
 * `color`: neutral or danger. `as` renders another element with the same styling, such as a router Link.
 */
export default function IconButton({
  icon: Icon,
  label,
  color = 'neutral',
  size = 'medium',
  as: Component = 'button',
  className,
  ...rest
}) {
  const { className: sizeClass, iconSize } = ICON_BUTTON_SIZE[size];

  return (
    <Component
      type={Component === 'button' ? 'button' : undefined}
      className={classNames('icon-btn', ICON_BUTTON_COLOR_CLASS[color], sizeClass, className)}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon size={iconSize} />
    </Component>
  );
}
