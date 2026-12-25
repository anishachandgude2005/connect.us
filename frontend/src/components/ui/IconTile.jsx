/** A rounded tile holding an icon, coloured by `tone`: a Badge variant (purple, info, warning, danger, success, neutral). */
export default function IconTile({ icon: Icon, tone = 'purple', size = 16, className = 'icon-tile' }) {
  return (
    <span className={`${className} tone-${tone}`} aria-hidden="true">
      <Icon size={size} />
    </span>
  );
}
