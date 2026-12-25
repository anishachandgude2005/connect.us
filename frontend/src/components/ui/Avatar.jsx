import { getInitials } from '../../utils/format';

const AVATAR_CLASS = {
  regular: 'member-avatar',
  small: 'member-avatar member-avatar--small',
};

/** A person's initials in a purple circle; decorative, so the name must be shown beside it. */
export default function Avatar({ name, size = 'regular' }) {
  return (
    <span className={AVATAR_CLASS[size]} aria-hidden="true">
      {getInitials(name)}
    </span>
  );
}
