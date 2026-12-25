/** A panel's heading row: icon tile, title and subtitle, with the panel's controls (search) on the right. */
export default function PanelHeader({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="panel-header">
      <div className="panel-heading">
        {Icon && (
          <span className="panel-heading-icon" aria-hidden="true">
            <Icon size={18} />
          </span>
        )}
        <div className="panel-heading-text">
          <h3 className="panel-title">{title}</h3>
          {subtitle && <p className="panel-subtitle">{subtitle}</p>}
        </div>
      </div>
      {children && <div className="panel-header-controls">{children}</div>}
    </div>
  );
}
