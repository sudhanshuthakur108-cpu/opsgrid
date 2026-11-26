import { describe, expect, it } from 'vitest';
import { appReducer } from '../../src/reducers/rootReducer';
import * as act from '../../src/reducers/actions';
import { SHIPMENT_STATUS as S } from '../../src/data/constants';
import { fixed, makeShipment, smallState } from '../fixtures';

let n = 0;
const run = (state, ...actions) => actions.reduce((s, a) => appReducer(s, fixed(a, '2026-11-26T12:00:00.000Z', `H${(n += 1)}`)), state);

describe('undo / redo', () => {
  it('undoes and redoes a status change including its side effects', () => {
    const base = smallState([makeShipment('SHP-000001', { status: S.IN_TRANSIT })]);
    const changed = run(base, act.changeShipmentStatus({ id: 'SHP-000001', to: S.DELAYED, confirmed: true }));
    expect(changed.exceptions).toHaveLength(1);
    expect(changed.history.past).toHaveLength(1);

    const undone = run(changed, act.undo());
    expect(undone.shipments[0]).toBe(base.shipments[0]);
    expect(undone.exceptions).toHaveLength(0);
    expect(undone.history.future).toHaveLength(1);
    expect(undone.activity[0].description).toMatch(/^Undid: Status → Delayed/);

    const redone = run(undone, act.redo());
    expect(redone.shipments[0].status).toBe(S.DELAYED);
    expect(redone.exceptions).toHaveLength(1);
  });

  it('restores deleted shipments at their original position', () => {
    const base = smallState([makeShipment('SHP-000001'), makeShipment('SHP-000002', { trackingNumber: 'OG2' }), makeShipment('SHP-000003', { trackingNumber: 'OG3' })]);
    const deleted = run(base, act.deleteShipments(['SHP-000002']));
    const undone = run(deleted, act.undo());
    expect(undone.shipments.map((s) => s.id)).toEqual(['SHP-000001', 'SHP-000002', 'SHP-000003']);
  });

  it('refuses to undo when the record changed afterwards (e.g. by live mode)', () => {
    const base = smallState([makeShipment('SHP-000001')]);
    let state = run(base, act.changeShipmentStatus({ id: 'SHP-000001', to: S.PICKED_UP }));
    // A non-undoable change touches the same record
    state = run(state, act.setLiveMode(true), act.liveTick());
    const attempted = run(state, act.undo());
    expect(attempted.shipments[0]).toBe(state.shipments[0]);
    expect(attempted.history.past).toHaveLength(0);
    expect(attempted.ui.notifications[0].title).toMatch(/Cannot undo/);
  });

  it('a new undoable action clears the redo stack; UI actions are not recorded', () => {
    let state = run(smallState(), act.changeShipmentStatus({ id: 'SHP-000001', to: S.PICKED_UP }), act.undo());
    expect(state.history.future).toHaveLength(1);
    state = run(state, act.toggleSidebar());
    expect(state.history.future).toHaveLength(1);
    state = run(state, act.addShipmentNote('SHP-000001', 'Dock 4'));
    expect(state.history.future).toHaveLength(0);
  });

  it('data reset clears history', () => {
    const state = run(smallState(), act.changeShipmentStatus({ id: 'SHP-000001', to: S.PICKED_UP }));
    const dataset = { shipments: [], exceptions: [], carriers: state.carriers, activity: [], meta: { seed: 2 } };
    const reset = run(state, act.resetData(dataset));
    expect(reset.history.past).toHaveLength(0);
    expect(reset.shipments).toHaveLength(0);
  });
});
