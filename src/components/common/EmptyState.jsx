import { Inbox } from 'lucide-react';
import './CommonComponents.css';

function EmptyState({
  icon: Icon = Inbox,
  title = 'No items found',
  description = '',
  action = null,
}) {
  return (
    <div className="empty-state-box card">
      <div className="empty-state-icon" aria-hidden="true">
        <Icon size={24} />
      </div>
      <h3 className="empty-state-title">{title}</h3>
      {description && <p className="empty-state-desc">{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}

export default EmptyState;
