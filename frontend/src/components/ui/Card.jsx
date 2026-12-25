import { classNames } from '../../utils/classNames';

/** The white rounded surface every panel sits on. `as` changes the element (a section by default). */
export default function Card({ as: Component = 'section', className, children, ...rest }) {
  return (
    <Component className={classNames('card', className)} {...rest}>
      {children}
    </Component>
  );
}
