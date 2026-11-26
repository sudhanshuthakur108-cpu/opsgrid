import { describe, expect, it } from 'vitest';
import { appReducer } from '../../src/reducers/rootReducer';
import * as act from '../../src/reducers/actions';
import { ACTIVITY_TYPE as A, EXCEPTION_CATEGORY as C, SHIPMENT_STATUS as S } from '../../src/data/constants';
import { fixed, makeShipment, smallState } from '../fixtures';

const run = (state, ...actions) => actions.reduce((s, a, i) => appReducer(s, fixed(a, `2026-11-26T12:0${i}:00.000Z`, `N${i}`)), state);

const newShipmentFields = (overrides = {}) => ({
  trackingNumber: 'OG9999999999',
  customer: 'Acme Corp',
  origin: { city: 'Boston', region: 'MA', country: 'US' },
  destination: { city: 'Miami', region: 'FL', country: 'US' },
  carrierId: 'CAR-01',
  priority: 'High',
  estimatedDelivery: '2026-12-01T17:00:00.000Z',
  weightKg: 42,
  pieces: 3,
  notes: '',
  ...overrides,
});

describe('shipment CRUD', () => {
  it('creates a shipment with a sequential id, Created event and activity entry', () => {
    const state = run(smallState(), act.createShipment(newShipmentFields()));
    const created = state.shipments.find((s) => s.trackingNumber === 'OG9999999999');
    expect(created.id).toBe('SHP-000002');
    expect(created.status).toBe(S.CREATED);
    expect(created.events).toHaveLength(1);
    expect(state.activity[0]).toMatchObject({ type: A.SHIPMENT_CREATED, entityId: created.id, entityType: 'shipment' });
    expect(state.meta.sequences.shipment).toBe(2);
  });

  it('rejects duplicate tracking numbers and unknown carriers', () => {
    const base = smallState();
    const dup = run(base, act.createShipment(newShipmentFields({ trackingNumber: base.shipments[0].trackingNumber })));
    expect(dup.shipments).toHaveLength(1);
    const badCarrier = run(base, act.createShipment(newShipmentFields({ carrierId: 'CAR-99' })));
    expect(badCarrier.shipments).toHaveLength(1);
  });

  it('updates fields, logs a carrier change separately and adds timeline notes', () => {
    const state = run(smallState(), act.updateShipment('SHP-000001', { customer: 'Renamed', carrierId: 'CAR-02' }));
    const s = state.shipments[0];
    expect(s.customer).toBe('Renamed');
    expect(s.carrierId).toBe('CAR-02');
    expect(s.events.at(-1).description).toMatch(/Carrier reassigned/);
    const types = state.activity.map((a) => a.type);
    expect(types).toContain(A.SHIPMENT_UPDATED);
    expect(types).toContain(A.CARRIER_CHANGED);
  });

  it('is a no-op when an update changes nothing', () => {
    const base = smallState();
    expect(run(base, act.updateShipment('SHP-000001', { customer: 'Test Co' }))).toBe(base);
  });

  it('deletes shipments and cascades their exceptions', () => {
    let state = run(smallState(), act.changeShipmentStatus({ id: 'SHP-000001', to: S.ADDRESS_ISSUE, confirmed: true }));
    expect(state.exceptions).toHaveLength(1);
    state = run(state, act.deleteShipments(['SHP-000001']));
    expect(state.shipments).toHaveLength(0);
    expect(state.exceptions).toHaveLength(0);
    expect(state.activity[0].type).toBe(A.SHIPMENT_DELETED);
  });
});

describe('atomic status transitions', () => {
  it('updates status, appends tracking event and activity in one step', () => {
    const before = smallState();
    const after = run(before, act.changeShipmentStatus({ id: 'SHP-000001', to: S.PICKED_UP }));
    const s = after.shipments[0];
    expect(s.status).toBe(S.PICKED_UP);
    expect(s.events).toHaveLength(2);
    expect(s.events.at(-1)).toMatchObject({ type: 'status', status: S.PICKED_UP });
    expect(after.activity[0]).toMatchObject({ type: A.STATUS_CHANGED, description: 'Status changed from Created to Picked Up' });
    // Slices that the transition does not touch keep their identity.
    expect(after.carriers).toBe(before.carriers);
  });

  it('ignores invalid transitions and unconfirmed overrides', () => {
    const base = smallState();
    expect(run(base, act.changeShipmentStatus({ id: 'SHP-000001', to: S.DELIVERED }))).toBe(base);
    expect(run(base, act.changeShipmentStatus({ id: 'SHP-000001', to: S.DELAYED }))).toBe(base);
  });

  it('raises an exception (and a notification) when entering an exceptional state', () => {
    const state = run(
      smallState([makeShipment('SHP-000001', { status: S.IN_TRANSIT, priority: 'Critical' })]),
      act.changeShipmentStatus({ id: 'SHP-000001', to: S.DELAYED, confirmed: true, note: 'Missed linehaul' }),
    );
    expect(state.exceptions).toHaveLength(1);
    expect(state.exceptions[0]).toMatchObject({ category: C.DELIVERY_DELAYED, status: 'Open', severity: 'Critical', shipmentId: 'SHP-000001', resolvedAt: null });
    expect(state.shipments[0].events.at(-1).override).toBe(true);
    expect(state.ui.notifications[0].level).toBe('critical');
    expect(state.activity.map((a) => a.type)).toEqual(expect.arrayContaining([A.STATUS_CHANGED, A.EXCEPTION_CREATED]));
  });

  it('does not duplicate an open exception of the same category', () => {
    const state = run(
      smallState([makeShipment('SHP-000001', { status: S.IN_TRANSIT })]),
      act.changeShipmentStatus({ id: 'SHP-000001', to: S.DELAYED, confirmed: true }),
      act.changeShipmentStatus({ id: 'SHP-000001', to: S.IN_TRANSIT }),
      act.changeShipmentStatus({ id: 'SHP-000001', to: S.DELAYED, confirmed: true }),
    );
    expect(state.exceptions).toHaveLength(1);
    expect(state.exceptions[0].history.at(-1).action).toBe('note');
  });

  it('auto-resolves delay exceptions on delivery and stamps deliveredAt', () => {
    const state = run(
      smallState([makeShipment('SHP-000001', { status: S.IN_TRANSIT })]),
      act.changeShipmentStatus({ id: 'SHP-000001', to: S.DELAYED, confirmed: true }),
      act.changeShipmentStatus({ id: 'SHP-000001', to: S.OUT_FOR_DELIVERY }),
      act.changeShipmentStatus({ id: 'SHP-000001', to: S.DELIVERED }),
    );
    const s = state.shipments[0];
    expect(s.status).toBe(S.DELIVERED);
    expect(s.deliveredAt).toBe('2026-11-26T12:02:00.000Z');
    expect(state.exceptions[0]).toMatchObject({ status: 'Resolved', resolvedAt: '2026-11-26T12:02:00.000Z' });
  });

  it('bulk status change applies only valid transitions', () => {
    const state = run(
      smallState([makeShipment('SHP-000001'), makeShipment('SHP-000002', { status: S.DELIVERED, trackingNumber: 'OG2' })]),
      act.bulkChangeStatus({ ids: ['SHP-000001', 'SHP-000002'], to: S.PICKED_UP }),
    );
    expect(state.shipments.map((s) => s.status)).toEqual([S.PICKED_UP, S.DELIVERED]);
  });
});

describe('exception workflow', () => {
  const withException = () =>
    run(smallState([makeShipment('SHP-000001', { status: S.IN_TRANSIT })]), act.changeShipmentStatus({ id: 'SHP-000001', to: S.DELAYED, confirmed: true }));

  it('assigns, investigates and resolves with notes, history and activity', () => {
    let state = withException();
    const id = state.exceptions[0].id;
    state = run(state, act.assignException(id, 'OWN-02'), act.setExceptionStatus(id, 'Investigating'));
    expect(state.exceptions[0]).toMatchObject({ ownerId: 'OWN-02', status: 'Investigating' });

    state = run(state, act.resolveException({ id, notes: 'Rebooked on next linehaul departure.', followUpStatus: S.IN_TRANSIT }));
    const x = state.exceptions[0];
    expect(x.status).toBe('Resolved');
    expect(x.resolvedAt).toBeTruthy();
    expect(x.resolutionNotes).toBe('Rebooked on next linehaul departure.');
    expect(x.history.map((h) => h.action)).toEqual(['created', 'assigned', 'status', 'resolved']);
    // Follow-up status change applied atomically
    expect(state.shipments[0].status).toBe(S.IN_TRANSIT);
    expect(state.activity.map((a) => a.type)).toEqual(expect.arrayContaining([A.EXCEPTION_RESOLVED, A.STATUS_CHANGED]));
  });

  it('requires meaningful resolution notes', () => {
    const state = withException();
    const id = state.exceptions[0].id;
    expect(run(state, act.resolveException({ id, notes: 'ok' }))).toBe(state);
  });

  it('reopens a resolved exception and clears the resolution timestamp', () => {
    let state = withException();
    const id = state.exceptions[0].id;
    state = run(state, act.resolveException({ id, notes: 'Carrier confirmed recovery plan.' }), act.reopenException(id, 'Customer reports no movement'));
    expect(state.exceptions[0]).toMatchObject({ status: 'Open', resolvedAt: null });
  });

  it('manually raised exceptions are attached to the shipment timeline', () => {
    const state = run(smallState(), act.createException({ shipmentId: 'SHP-000001', category: C.DAMAGED, severity: 'High', description: 'Crushed carton on arrival at hub' }));
    expect(state.exceptions[0]).toMatchObject({ id: 'EXC-0001', category: C.DAMAGED, severity: 'High' });
    expect(state.shipments[0].events.at(-1).type).toBe('exception');
  });
});

describe('carriers, live mode and data reset', () => {
  it('reallocates only active shipments and never to a suspended carrier', () => {
    const base = smallState([makeShipment('SHP-000001'), makeShipment('SHP-000002', { status: S.DELIVERED, trackingNumber: 'OG2' })]);
    const state = run(base, act.reallocateShipments({ fromId: 'CAR-01', toId: 'CAR-02', shipmentIds: ['SHP-000001', 'SHP-000002'] }));
    expect(state.shipments.map((s) => s.carrierId)).toEqual(['CAR-02', 'CAR-01']);
    expect(run(base, act.reallocateShipments({ fromId: 'CAR-01', toId: 'CAR-03', shipmentIds: ['SHP-000001'] }))).toBe(base);
  });

  it('live ticks only run while enabled and are deterministic', () => {
    const base = smallState([makeShipment('SHP-000001'), makeShipment('SHP-000002', { trackingNumber: 'OG2' })]);
    expect(run(base, act.liveTick())).toBe(base);
    const a = run(base, act.setLiveMode(true), act.liveTick(), act.liveTick());
    const b = run(base, act.setLiveMode(true), act.liveTick(), act.liveTick());
    expect(a.shipments.map((s) => s.status)).toEqual(b.shipments.map((s) => s.status));
    expect(a.ui.live.tick).toBe(2);
    const simulated = a.shipments.flatMap((s) => s.events).filter((e) => e.simulated);
    expect(simulated.length).toBe(2);
  });

  it('logs explicit activity entries', () => {
    const state = run(smallState(), act.logActivity({ type: A.DATA_EXPORTED, entityType: 'system', description: 'Exported 1 shipment' }));
    expect(state.activity[0]).toMatchObject({ type: A.DATA_EXPORTED, actor: 'Alex Morgan' });
  });

  it('respects notification preferences', () => {
    let state = run(smallState(), act.updatePreferences({ notifications: { success: false } }));
    state = run(state, act.pushNotification({ level: 'success', title: 'hidden' }), act.pushNotification({ level: 'warning', title: 'shown' }));
    expect(state.ui.notifications.map((n) => n.title)).toEqual(['shown']);
  });
});
