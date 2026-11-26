import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, PackageX, Pencil, Radar, RefreshCcw, Trash2 } from 'lucide-react';
import { PageHeader } from '../shared/PageHeader';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ConfirmDialog } from '../../components/ui/Modal';
import { PriorityTag, StatusBadge } from '../../components/ui/Badge';
import { useCarriers, useExceptions, useOpsDispatch, useShipment } from '../../context/hooks';
import { deleteShipments } from '../../reducers/actions';
import { EXCEPTION_STATUS, TERMINAL_STATUSES } from '../../data/constants';
import { useNow } from '../../hooks/useNow';
import { useToast } from '../../components/ui/Toast';
import { RouteProgress, TrackingTimeline } from '../tracking/TrackingTimeline';
import { AddNoteForm, CarrierInfo, RelatedExceptions, ShipmentOverview, StatusHistory } from './ShipmentPanels';
import { ShipmentFormModal } from './ShipmentFormModal';
import { StatusChangeDialog } from './StatusChangeDialog';
import { ReportExceptionModal } from '../exceptions/ReportExceptionModal';
import { Tabs } from '../../components/ui/Controls';

export default function ShipmentDetailPage() {
  const { id } = useParams();
  const shipment = useShipment(id);
  const { byId: carriersById } = useCarriers();
  const { byShipment } = useExceptions();
  const dispatch = useOpsDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow();
  const [dialog, setDialog] = useState(null);
  const [tab, setTab] = useState('timeline');

  if (!shipment) {
    return (
      <div className="page">
        <PageHeader title="Shipment not found" documentTitle="Shipment not found" />
        <Card>
          <EmptyState
            icon={PackageX}
            title={`No shipment with ID ${id}`}
            description="It may have been deleted, or the link is incorrect. Deleted shipments can be restored with Undo while this session is open."
            action={<Link className="btn btn--primary" to="/shipments">Back to shipments</Link>}
          />
        </Card>
      </div>
    );
  }

  const exceptions = byShipment.get(shipment.id) ?? [];
  const open = exceptions.filter((x) => x.status !== EXCEPTION_STATUS.RESOLVED);
  const carrier = carriersById.get(shipment.carrierId);
  const close = () => setDialog(null);

  return (
    <div className="page">
      <div>
        <Link to="/shipments" className="btn btn--ghost btn--sm" style={{ marginLeft: -8 }}>
          <ArrowLeft size={14} aria-hidden="true" /> Shipments
        </Link>
      </div>
      <PageHeader
        title={<span className="mono">{shipment.trackingNumber}</span>}
        documentTitle={shipment.trackingNumber}
        actions={
          <>
            <Button icon={Radar} onClick={() => navigate(`/tracking?q=${shipment.trackingNumber}`)}>Track</Button>
            <Button icon={Pencil} onClick={() => setDialog('edit')}>Edit</Button>
            <Button icon={AlertTriangle} onClick={() => setDialog('exception')}>Report exception</Button>
            <Button icon={Trash2} variant="ghost" onClick={() => setDialog('delete')} aria-label="Delete shipment" className="text-danger">Delete</Button>
            <Button variant="primary" icon={RefreshCcw} onClick={() => setDialog('status')} disabled={shipment.status === 'Returned'}>
              Update status
            </Button>
          </>
        }
      >
        <div className="row row--wrap" style={{ marginTop: 4 }}>
          <StatusBadge status={shipment.status} />
          <PriorityTag priority={shipment.priority} />
          <span className="subtle">{shipment.id} · {shipment.customer} · {carrier?.name}</span>
        </div>
      </PageHeader>

      {open.length > 0 && (
        <div className="callout callout--warning" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>
            {open.length} open exception{open.length > 1 ? 's' : ''}: {open.map((x) => (
              <Link key={x.id} to={`/exceptions?selected=${x.id}`} style={{ marginRight: 8 }}>{x.id} ({x.category})</Link>
            ))}
          </span>
        </div>
      )}

      <div className="grid grid--main-side">
        <div className="stack" style={{ gap: 16, minWidth: 0 }}>
          <Card>
            <div className="card__body">
              <RouteProgress shipment={shipment} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Tracking" subtitle={`${shipment.events.length} events`} />
            <div style={{ padding: '8px 16px 0' }}>
              <Tabs
                label="Tracking views"
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: 'timeline', label: 'Timeline', count: shipment.events.length },
                  { value: 'history', label: 'Status history', count: shipment.events.filter((e) => e.type === 'status').length },
                ]}
              />
            </div>
            {tab === 'timeline' ? (
              <div className="card__body stack">
                {!TERMINAL_STATUSES.includes(shipment.status) && <AddNoteForm shipmentId={shipment.id} />}
                <TrackingTimeline events={shipment.events} />
              </div>
            ) : (
              <div className="card__body--flush">
                <StatusHistory events={shipment.events} />
              </div>
            )}
          </Card>
        </div>
        <div className="stack" style={{ gap: 16, minWidth: 0 }}>
          <ShipmentOverview shipment={shipment} now={now} />
          <CarrierInfo carrier={carrier} />
          <RelatedExceptions exceptions={exceptions} onReport={() => setDialog('exception')} />
        </div>
      </div>

      {dialog === 'edit' && <ShipmentFormModal open shipment={shipment} onClose={close} />}
      {dialog === 'status' && <StatusChangeDialog open shipments={[shipment]} onClose={close} />}
      {dialog === 'exception' && <ReportExceptionModal open shipment={shipment} onClose={close} />}
      <ConfirmDialog
        open={dialog === 'delete'}
        title={`Delete ${shipment.trackingNumber}?`}
        description={`The shipment${exceptions.length ? ` and ${exceptions.length} linked exception${exceptions.length > 1 ? 's' : ''}` : ''} will be removed. You can undo this from the top bar.`}
        confirmLabel="Delete shipment"
        onCancel={close}
        onConfirm={() => {
          dispatch(deleteShipments([shipment.id]));
          toast.success('Shipment deleted', 'Use Undo to restore it.');
          navigate('/shipments');
        }}
      />
    </div>
  );
}
