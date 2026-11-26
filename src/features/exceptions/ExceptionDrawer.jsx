import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, MessageSquare, Play, RotateCcw, UserPlus } from 'lucide-react';
import { Modal, ModalBody } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { SelectInput, TextArea, TextInput } from '../../components/ui/FormField';
import { SeverityTag, StatusBadge } from '../../components/ui/Badge';
import { useOpsDispatch } from '../../context/hooks';
import {
  addExceptionNote,
  assignException,
  reopenException,
  resolveException,
  setExceptionStatus,
  updateException,
} from '../../reducers/actions';
import { EXCEPTION_STATUS, OPS_OWNERS, SEVERITIES, ownerName } from '../../data/constants';
import { availableTransitions, getTransition } from '../../services/statusRules';
import { validateResolution } from '../../services/validation';
import { formatDateTime, formatRelative } from '../../utils/dates';
import { useToast } from '../../components/ui/Toast';

const HISTORY_LABEL = {
  created: 'Created',
  assigned: 'Assignment',
  status: 'Status',
  updated: 'Updated',
  note: 'Note',
  resolved: 'Resolved',
  reopened: 'Reopened',
};

function ResolveForm({ exception, shipment, onDone }) {
  const dispatch = useOpsDispatch();
  const toast = useToast();
  const [notes, setNotes] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const error = submitted ? validateResolution(notes) : null;
  const options = useMemo(() => {
    if (!shipment) return [];
    const { normal, override } = availableTransitions(shipment.status);
    return [...normal.map((s) => ({ value: s, label: s })), ...override.map((s) => ({ value: s, label: `${s} (override)` }))];
  }, [shipment]);
  const isOverride = followUp && shipment && getTransition(shipment.status, followUp).kind === 'override';

  return (
    <form
      className="stack resolve-form"
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
        if (validateResolution(notes)) return;
        dispatch(resolveException({ id: exception.id, notes, followUpStatus: followUp || null, confirmed: Boolean(isOverride) }));
        toast.success(`${exception.id} resolved`, followUp ? `Shipment moved to ${followUp}` : undefined);
        onDone();
      }}
    >
      <TextArea label="Resolution notes" required value={notes} onChange={(e) => setNotes(e.target.value)} error={error} placeholder="What was done to resolve this exception?" data-autofocus rows={3} />
      {options.length > 0 && (
        <SelectInput
          label="Follow-up shipment status"
          value={followUp}
          onChange={(e) => setFollowUp(e.target.value)}
          options={options}
          placeholder={`No change (stays ${shipment.status})`}
          hint={isOverride ? 'This is an override — resolving confirms it.' : 'Optionally advance the shipment in the same step.'}
        />
      )}
      <div className="row">
        <Button type="submit" variant="primary" icon={CheckCircle2}>Resolve exception</Button>
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

/** Exception detail drawer: assignment, workflow, notes and full history. */
export function ExceptionDrawer({ exception, shipment, onClose }) {
  const dispatch = useOpsDispatch();
  const toast = useToast();
  const [mode, setMode] = useState(null); // 'resolve' | 'reopen'
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const resolved = exception.status === EXCEPTION_STATUS.RESOLVED;

  return (
    <Modal open variant="drawer" onClose={onClose} title={`${exception.id} · ${exception.category}`} description={`Raised ${formatRelative(exception.createdAt)} · updated ${formatRelative(exception.updatedAt)}`}>
      <ModalBody>
        <div className="stack" style={{ gap: 20 }}>
          <div className="row row--wrap">
            <StatusBadge status={exception.status} />
            <SeverityTag severity={exception.severity} />
            <span className="subtle">Owner: {ownerName(exception.ownerId)}</span>
          </div>

          <p>{exception.description}</p>

          {shipment ? (
            <Link to={`/shipments/${shipment.id}`} className="card related-shipment">
              <div className="row row--between">
                <div>
                  <div className="subtle" style={{ fontSize: 12 }}>Related shipment</div>
                  <div className="mono" style={{ fontWeight: 600 }}>{shipment.trackingNumber}</div>
                  <div className="subtle">{shipment.customer} · {shipment.origin.city} → {shipment.destination.city}</div>
                </div>
                <div className="stack" style={{ alignItems: 'flex-end', gap: 6 }}>
                  <StatusBadge status={shipment.status} />
                  <span className="row" style={{ gap: 4, fontSize: 12 }}>Open <ExternalLink size={12} aria-hidden="true" /></span>
                </div>
              </div>
            </Link>
          ) : (
            <div className="callout">The related shipment no longer exists.</div>
          )}

          {!resolved && (
            <div className="form-grid">
              <SelectInput
                label="Assigned owner"
                value={exception.ownerId ?? ''}
                placeholder="Unassigned"
                options={OPS_OWNERS.map((o) => ({ value: o.id, label: `${o.name} · ${o.team}` }))}
                onChange={(e) => {
                  dispatch(assignException(exception.id, e.target.value || null));
                  toast.success(e.target.value ? `Assigned to ${ownerName(e.target.value)}` : 'Exception unassigned', exception.id);
                }}
              />
              <SelectInput label="Severity" value={exception.severity} options={SEVERITIES} onChange={(e) => dispatch(updateException(exception.id, { severity: e.target.value }))} />
            </div>
          )}

          <div className="stack" style={{ gap: 10 }}>
            <div className="form-section__title">Workflow</div>
            <ol className="workflow" aria-label="Exception workflow">
              {[EXCEPTION_STATUS.OPEN, EXCEPTION_STATUS.INVESTIGATING, EXCEPTION_STATUS.RESOLVED].map((s, i, arr) => {
                const idx = arr.indexOf(exception.status);
                return (
                  <li key={s} data-done={i <= idx} aria-current={i === idx ? 'step' : undefined}>
                    {s}
                  </li>
                );
              })}
            </ol>
            {!resolved && mode !== 'resolve' && (
              <div className="row row--wrap">
                {exception.status === EXCEPTION_STATUS.OPEN && (
                  <Button icon={Play} onClick={() => { dispatch(setExceptionStatus(exception.id, EXCEPTION_STATUS.INVESTIGATING)); toast.success('Investigation started', exception.id); }}>
                    Start investigation
                  </Button>
                )}
                {!exception.ownerId && (
                  <Button icon={UserPlus} onClick={() => dispatch(assignException(exception.id, OPS_OWNERS[0].id))} title={`Assign to ${OPS_OWNERS[0].name}`}>
                    Assign to {OPS_OWNERS[0].name.split(' ')[0]}
                  </Button>
                )}
                <Button variant="primary" icon={CheckCircle2} onClick={() => setMode('resolve')}>Resolve…</Button>
              </div>
            )}
            {mode === 'resolve' && !resolved && <ResolveForm exception={exception} shipment={shipment} onDone={() => setMode(null)} />}
            {resolved && (
              <div className="callout callout--info" style={{ flexDirection: 'column', gap: 6 }}>
                <span>
                  <strong>Resolved {formatDateTime(exception.resolvedAt)}</strong>
                </span>
                <span>{exception.resolutionNotes}</span>
              </div>
            )}
            {resolved && mode !== 'reopen' && (
              <div>
                <Button icon={RotateCcw} onClick={() => setMode('reopen')}>Reopen…</Button>
              </div>
            )}
            {resolved && mode === 'reopen' && (
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reason.trim()) return;
                  dispatch(reopenException(exception.id, reason));
                  toast.warning(`${exception.id} reopened`);
                  setReason('');
                  setMode(null);
                }}
              >
                <TextInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for reopening" aria-label="Reason for reopening" className="grow" data-autofocus style={{ flex: 1 }} />
                <Button type="submit" disabled={!reason.trim()}>Reopen</Button>
              </form>
            )}
          </div>

          <div className="stack" style={{ gap: 10 }}>
            <div className="form-section__title">History</div>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                if (!note.trim()) return;
                dispatch(addExceptionNote(exception.id, note));
                setNote('');
              }}
            >
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an investigation note…" aria-label="Investigation note" />
              <Button type="submit" icon={MessageSquare} disabled={!note.trim()}>Add</Button>
            </form>
            <ol className="timeline">
              {[...exception.history].reverse().map((h) => (
                <li key={h.id} className="timeline__item">
                  <span className={`timeline__node ${h.action === 'resolved' ? 'timeline__node--success' : h.action === 'reopened' ? 'timeline__node--danger' : 'timeline__node--note'}`} aria-hidden="true">
                    {h.action === 'resolved' ? <CheckCircle2 size={13} /> : <MessageSquare size={12} />}
                  </span>
                  <div className="timeline__content">
                    <div className="timeline__title">
                      <span className="subtle" style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{HISTORY_LABEL[h.action] ?? h.action}</span>
                      <span style={{ fontWeight: 400 }}>{h.note}</span>
                    </div>
                    <div className="timeline__meta">{h.actor} · {formatDateTime(h.timestamp)}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </ModalBody>
    </Modal>
  );
}
