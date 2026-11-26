import { Inbox } from 'lucide-react';

export function EmptyState({ icon: Icon = Inbox, title, description, action, compact = false }) {
  return (
    <div className={`empty ${compact ? 'empty--compact' : ''}`} role="status">
      <span className="empty__icon">
        <Icon size={20} aria-hidden="true" />
      </span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}
