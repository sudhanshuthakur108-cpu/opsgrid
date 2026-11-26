import { memo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Database,
  Download,
  FilePlus2,
  History,
  Pencil,
  Radio,
  RefreshCcw,
  Settings,
  StickyNote,
  Trash2,
  Truck,
  Upload,
  UserPlus,
} from 'lucide-react';
import { ACTIVITY_LABELS, ACTIVITY_TYPE as A } from '../../data/constants';
import { formatDateTime, formatRelative } from '../../utils/dates';

const ICONS = {
  [A.SHIPMENT_CREATED]: [FilePlus2, 'primary'],
  [A.SHIPMENT_UPDATED]: [Pencil, 'neutral'],
  [A.SHIPMENT_DELETED]: [Trash2, 'danger'],
  [A.STATUS_CHANGED]: [RefreshCcw, 'primary'],
  [A.CARRIER_CHANGED]: [Truck, 'neutral'],
  [A.TRACKING_NOTE]: [StickyNote, 'neutral'],
  [A.EXCEPTION_CREATED]: [AlertTriangle, 'warning'],
  [A.EXCEPTION_ASSIGNED]: [UserPlus, 'neutral'],
  [A.EXCEPTION_UPDATED]: [Pencil, 'warning'],
  [A.EXCEPTION_RESOLVED]: [CheckCircle2, 'success'],
  [A.EXCEPTION_REOPENED]: [AlertTriangle, 'danger'],
  [A.CARRIER_STATUS_CHANGED]: [Truck, 'warning'],
  [A.SHIPMENTS_REALLOCATED]: [ArrowRightLeft, 'primary'],
  [A.DATA_IMPORTED]: [Upload, 'success'],
  [A.DATA_EXPORTED]: [Download, 'neutral'],
  [A.DATA_RESET]: [Database, 'warning'],
  [A.HISTORY_UNDO]: [History, 'neutral'],
  [A.HISTORY_REDO]: [History, 'neutral'],
  [A.LIVE_MODE]: [Radio, 'violet'],
  [A.SETTINGS_UPDATED]: [Settings, 'neutral'],
};

/** Link to the entity an activity refers to, or null when it no longer exists. */
export function entityHref(item, { shipmentsById, exceptionsById, carriersById }) {
  if (!item.entityId) return null;
  if (item.entityType === 'shipment') return shipmentsById.has(item.entityId) ? `/shipments/${item.entityId}` : null;
  if (item.entityType === 'exception') return exceptionsById.has(item.entityId) ? `/exceptions?selected=${item.entityId}` : null;
  if (item.entityType === 'carrier') return carriersById.has(item.entityId) ? `/carriers?carrier=${item.entityId}` : null;
  return null;
}

export const ActivityItem = memo(function ActivityItem({ item, href, compact = false }) {
  const [Icon, tone] = ICONS[item.type] ?? [History, 'neutral'];
  return (
    <li className="activity-item">
      <span className={`activity-item__icon kpi__icon kpi__icon--${tone}`} aria-hidden="true">
        <Icon size={13} />
      </span>
      <div className="activity-item__body">
        <div className="activity-item__line">
          <span className="activity-item__type">{ACTIVITY_LABELS[item.type] ?? item.type}</span>
          {item.entityLabel &&
            (href ? (
              <Link to={href} className="mono activity-item__entity">
                {item.entityLabel}
              </Link>
            ) : (
              <span className="mono activity-item__entity subtle" title={item.entityType === 'system' ? undefined : 'Record no longer exists'}>
                {item.entityLabel}
              </span>
            ))}
        </div>
        <div className="activity-item__desc">{item.description}</div>
        <div className="activity-item__meta">
          <span>{item.actor}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={item.timestamp} title={formatDateTime(item.timestamp)}>
            {compact ? formatRelative(item.timestamp) : formatDateTime(item.timestamp)}
          </time>
        </div>
      </div>
    </li>
  );
});
