import { useNavigate } from 'react-router-dom';
import { AlertOctagon, AlertTriangle, Bell, BellOff, CheckCheck, CheckCircle2, Info, Trash2, X } from 'lucide-react';
import { Popover } from '../ui/Popover';
import { IconButton } from '../ui/Button';
import { useOpsDispatch, useUI } from '../../context/hooks';
import { clearNotifications, markAllNotificationsRead, markNotificationRead, removeNotification } from '../../reducers/actions';
import { formatRelative } from '../../utils/dates';

const ICONS = { critical: AlertOctagon, warning: AlertTriangle, success: CheckCircle2, info: Info };
const LEVEL_LABEL = { critical: 'Critical', warning: 'Warning', success: 'Success', info: 'Info' };

export function NotificationCenter() {
  const { notifications } = useUI();
  const dispatch = useOpsDispatch();
  const navigate = useNavigate();
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <Popover
      label="Notifications"
      panelClassName="notif-panel"
      trigger={({ props }) => <IconButton icon={Bell} label={unread ? `Notifications (${unread} unread)` : 'Notifications'} badge={unread} {...props} />}
    >
      {({ close }) => (
        <>
          <div className="notif-panel__header">
            <h2>Notifications</h2>
            <div className="row" style={{ gap: 2 }}>
              <IconButton icon={CheckCheck} size="sm" label="Mark all as read" disabled={!unread} onClick={() => dispatch(markAllNotificationsRead())} />
              <IconButton icon={Trash2} size="sm" label="Clear all notifications" disabled={!notifications.length} onClick={() => dispatch(clearNotifications())} />
            </div>
          </div>
          <div className="notif-panel__list" role="list">
            {notifications.length === 0 ? (
              <div className="empty empty--compact">
                <span className="empty__icon">
                  <BellOff size={18} aria-hidden="true" />
                </span>
                <h3>You&apos;re all caught up</h3>
                <p>Critical exceptions, imports and system events appear here.</p>
              </div>
            ) : (
              notifications.map((n) => {
                const Icon = ICONS[n.level] ?? Info;
                return (
                  <div key={n.id} className="notif" data-read={n.read} role="listitem">
                    <span className={`notif__icon notif__icon--${n.level}`} title={LEVEL_LABEL[n.level]}>
                      <Icon size={14} aria-hidden="true" />
                    </span>
                    <button
                      type="button"
                      className="notif__body"
                      style={{ border: 0, background: 'none', textAlign: 'left', padding: 0 }}
                      onClick={() => {
                        dispatch(markNotificationRead(n.id));
                        if (n.link) {
                          navigate(n.link);
                          close();
                        }
                      }}
                    >
                      <div className="notif__title">
                        <span className="sr-only">{LEVEL_LABEL[n.level]}: </span>
                        {n.title}
                      </div>
                      {n.message && <div className="notif__msg">{n.message}</div>}
                      <div className="notif__time">{formatRelative(n.timestamp)}</div>
                    </button>
                    <IconButton icon={X} size="sm" label="Dismiss notification" onClick={() => dispatch(removeNotification(n.id))} />
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </Popover>
  );
}
