export default function DetailSection({ icon: Icon, title, subtitle, children, action }) {
  return (
    <section className="media-detail-section">
      <div className="media-detail-section__header">
        <div className="media-detail-section__title">
          {Icon ? <Icon size={18} /> : null}
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
        </div>
        {action}
      </div>
      <div className="media-detail-section__body">{children}</div>
    </section>
  );
}
