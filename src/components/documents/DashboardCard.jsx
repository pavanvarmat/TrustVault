import './Documents.css';

function DashboardCard({ title, value, subtitle = '', icon: Icon, accent = 'navy' }) {
  return (
    <article className="dashboard-stat-card card">
      <div className="dashboard-stat-top">
        <span className="dashboard-stat-title">{title}</span>
        {Icon && (
          <span className={`dashboard-stat-icon accent-${accent}`} aria-hidden="true">
            <Icon size={20} />
          </span>
        )}
      </div>
      <div className="dashboard-stat-value">{value}</div>
      {subtitle && <p className="dashboard-stat-subtitle">{subtitle}</p>}
    </article>
  );
}

export default DashboardCard;
