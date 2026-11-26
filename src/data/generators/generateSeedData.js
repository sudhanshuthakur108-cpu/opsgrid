import { createRandom } from '../../utils/random';
import { padId } from '../../utils/ids';
import {
  ACTIVITY_TYPE as A,
  EXCEPTION_CATEGORY as C,
  EXCEPTION_STATUS as ES,
  OPS_OWNERS,
  SHIPMENT_STATUS as S,
  SYSTEM_ACTORS,
} from '../constants';
import {
  ADDRESS_REASONS,
  CARRIER_SEED,
  CITIES,
  CUSTOMERS,
  DELAY_REASONS,
  FAILED_REASONS,
  HUBS,
  INTEGRATION_ACTOR,
  PORTAL_ACTOR,
  RESOLUTION_NOTES,
  SEED_ACTORS,
} from '../seed/reference';
import { formatLocation } from '../../utils/format';
import { severityFor } from '../../services/exceptionRules';

const HOUR = 3600000;
const DAY = 24 * HOUR;

export const DEFAULT_SEED = 20261;
export const SEED_TARGETS = { shipments: 250, carriers: 12, exceptions: 40, maxActivity: 1000 };

/* ------------------------------------------------------------------ */
/* Carriers                                                           */
/* ------------------------------------------------------------------ */

export function generateCarriers() {
  return CARRIER_SEED.map(({ profile, contact, ...carrier }, i) => ({
    ...carrier,
    contact: {
      name: contact,
      email: `${contact.split(' ')[0].toLowerCase()}@${carrier.code.toLowerCase()}-logistics.example`,
      phone: `+1 (555) 01${String(i + 10).padStart(2, '0')}`,
    },
    notes: '',
  }));
}

/* ------------------------------------------------------------------ */
/* Shipments                                                          */
/* ------------------------------------------------------------------ */

function pickScenario(rand, profile, ageDays) {
  const r = rand.next();
  const inc = profile.incident;
  if (r < inc * 0.5) return 'returned';
  if (r < inc * 1.5) return 'failedAttempt';
  if (r < inc * 2.3) return 'addressIssue';
  if (r < inc * 2.3 + 0.05 && ageDays > 3 && ageDays < 12) return 'stalled';
  // Network disruption affecting part of this week's volume (long, unrecovered delay).
  if (ageDays < 8 && rand.chance(0.16)) return 'disrupted';
  return rand.chance(profile.onTime) ? 'onTime' : 'late';
}

/**
 * Shipment age in days over a 60-day window with mild volume growth
 * (density rises ~20% from the oldest to the newest day), via rejection
 * sampling so it stays deterministic for a given seed.
 */
export const SEED_WINDOW_DAYS = 60;
function sampleAgeDays(rand) {
  for (;;) {
    const age = rand.float(0.05, SEED_WINDOW_DAYS);
    const density = 0.9 + 0.2 * (1 - age / SEED_WINDOW_DAYS);
    if (rand.next() * 1.1 < density) return age;
  }
}

function at17(date) {
  const d = new Date(date);
  d.setHours(17, 0, 0, 0);
  return d;
}

/** Build the full planned event list for a scenario (later truncated at "now"). */
function planEvents({ rand, scenario, createdMs, etaMs, origin, destination, hub }) {
  const planned = etaMs - createdMs;
  const ev = [];
  const push = (offsetMs, status, location, description, type = 'status') =>
    ev.push({ t: createdMs + offsetMs, status, location, description, type });

  let actual;
  if (scenario === 'late') actual = planned + rand.float(0.6, 4) * DAY;
  else if (scenario === 'disrupted') actual = planned + rand.float(3, 6) * DAY;
  else actual = planned * rand.float(0.7, 0.98);

  const o = formatLocation(origin);
  const d = formatLocation(destination);
  push(0, S.CREATED, o, 'Shipment created — label generated');
  push(actual * rand.float(0.05, 0.1), S.PICKED_UP, o, 'Picked up by carrier');
  push(actual * 0.22, S.IN_TRANSIT, `${o} facility`, 'Departed origin facility');

  if (scenario === 'stalled') return { events: ev, stalled: true };

  push(actual * 0.5, S.IN_TRANSIT, `${hub} hub`, `Arrived at ${hub} sortation hub`, 'scan');

  if (scenario === 'onTime') {
    push(actual - rand.float(2, 6) * HOUR, S.OUT_FOR_DELIVERY, d, 'Out for delivery');
    push(actual, S.DELIVERED, d, 'Delivered — signed by consignee');
  } else if (scenario === 'late' || scenario === 'disrupted') {
    // Delays are flagged at the hub when a linehaul connection is missed.
    const flaggedAt = actual * rand.float(0.52, 0.6);
    push(flaggedAt, S.DELAYED, `${hub} hub`, `Delay — ${rand.pick(DELAY_REASONS)}`);
    const recovered = flaggedAt + (actual - flaggedAt) * (scenario === 'disrupted' ? 0.85 : 0.7);
    push(recovered, S.IN_TRANSIT, `${hub} hub`, 'Departed hub after delay recovery');
    push(actual - rand.float(2, 5) * HOUR, S.OUT_FOR_DELIVERY, d, 'Out for delivery');
    push(actual, S.DELIVERED, d, 'Delivered — signed by consignee');
  } else if (scenario === 'failedAttempt') {
    push(actual - 5 * HOUR, S.OUT_FOR_DELIVERY, d, 'Out for delivery');
    push(actual - 1 * HOUR, S.FAILED_DELIVERY, d, `Delivery attempt failed — ${rand.pick(FAILED_REASONS)}`);
    push(actual + 20 * HOUR, S.OUT_FOR_DELIVERY, d, 'Out for delivery — second attempt');
    push(actual + 25 * HOUR, S.DELIVERED, d, 'Delivered on second attempt');
  } else if (scenario === 'addressIssue') {
    push(actual * 0.62, S.ADDRESS_ISSUE, `${d} facility`, `Address verification required — ${rand.pick(ADDRESS_REASONS)}`);
    push(actual * 0.62 + rand.float(14, 36) * HOUR, S.IN_TRANSIT, `${d} facility`, 'Address confirmed — released for delivery');
    push(actual + 22 * HOUR, S.OUT_FOR_DELIVERY, d, 'Out for delivery');
    push(actual + 27 * HOUR, S.DELIVERED, d, 'Delivered — signed by consignee');
  } else if (scenario === 'returned') {
    push(actual - 5 * HOUR, S.OUT_FOR_DELIVERY, d, 'Out for delivery');
    push(actual - 1 * HOUR, S.FAILED_DELIVERY, d, `Delivery attempt failed — ${rand.pick(FAILED_REASONS)}`);
    push(actual + rand.float(2, 4) * DAY, S.RETURNED, o, 'Returned to sender after failed delivery attempts');
  }
  return { events: ev, stalled: false };
}

function generateShipments(rand, anchor, carriers) {
  const now = anchor.getTime();
  const plans = [];
  const usedTracking = new Set();

  for (let i = 0; i < SEED_TARGETS.shipments; i += 1) {
    const ageDays = sampleAgeDays(rand);
    const createdMs = now - ageDays * DAY - rand.int(1, 9) * HOUR;

    const eligible = CARRIER_SEED.filter((c) => !(c.status === 'Suspended' && ageDays < 30));
    const carrierSeed = rand.weighted(eligible, eligible.map((c) => c.profile.share));
    const carrier = carriers.find((c) => c.id === carrierSeed.id);

    const origin = rand.pick(CITIES);
    let destination = rand.pick(CITIES);
    while (destination.city === origin.city) destination = rand.pick(CITIES);

    const priority = rand.weighted(['Low', 'Standard', 'High', 'Critical'], [15, 54, 22, 9]);
    const international = origin.country !== destination.country;
    const adjust = { Low: 1, Standard: 0, High: -0.5, Critical: -1 }[priority];
    const transitDays = Math.max(1, carrier.slaDays + (international ? 2 : 0) + adjust);
    let eta = at17(new Date(createdMs + transitDays * DAY));
    if (eta.getTime() - createdMs < 14 * HOUR) eta = at17(new Date(eta.getTime() + DAY));

    const scenario = pickScenario(rand, carrierSeed.profile, ageDays);
    const hub = rand.pick(HUBS);
    const { events: planned, stalled } = planEvents({
      rand, scenario, createdMs, etaMs: eta.getTime(), origin, destination, hub,
    });

    let tracking;
    do {
      tracking = `OG${String(rand.int(1000000000, 9999999999))}`;
    } while (usedTracking.has(tracking));
    usedTracking.add(tracking);

    plans.push({
      createdMs,
      tracking,
      customer: rand.pick(CUSTOMERS),
      origin,
      destination,
      carrierId: carrier.id,
      priority,
      eta,
      scenario,
      stalled,
      planned: planned.filter((e) => e.t <= now).sort((a, b) => a.t - b.t),
      weightKg: Math.round(rand.float(0.8, priority === 'Low' ? 1800 : 900) * 10) / 10,
      pieces: rand.int(1, 24),
      reference: `PO-${rand.int(10000, 99999)}`,
      creator: rand.chance(0.35) ? PORTAL_ACTOR : rand.pick(SEED_ACTORS),
    });
  }

  plans.sort((a, b) => a.createdMs - b.createdMs);

  return plans.map((p, idx) => {
    const id = padId('SHP', idx + 1, 6);
    const events = p.planned.map((e, k) => ({
      id: `EVT-${idx + 1}-${k + 1}`,
      type: e.type,
      status: e.status,
      location: e.location,
      description: e.description,
      timestamp: new Date(e.t).toISOString(),
      actor: k === 0 ? p.creator : INTEGRATION_ACTOR,
    }));
    const lastStatus = [...events].reverse().find((e) => e.type === 'status');
    const delivered = events.find((e) => e.status === S.DELIVERED);
    return {
      id,
      trackingNumber: p.tracking,
      reference: p.reference,
      customer: p.customer,
      origin: { ...p.origin },
      destination: { ...p.destination },
      carrierId: p.carrierId,
      status: lastStatus.status,
      priority: p.priority,
      weightKg: p.weightKg,
      pieces: p.pieces,
      createdAt: new Date(p.createdMs).toISOString(),
      updatedAt: events[events.length - 1].timestamp,
      estimatedDelivery: p.eta.toISOString(),
      deliveredAt: delivered ? delivered.timestamp : null,
      notes: '',
      events,
      _seed: { scenario: p.scenario, stalled: p.stalled, creator: p.creator },
    };
  });
}

/* ------------------------------------------------------------------ */
/* Exceptions                                                         */
/* ------------------------------------------------------------------ */

const STATUS_TO_CATEGORY = {
  [S.DELAYED]: C.DELIVERY_DELAYED,
  [S.FAILED_DELIVERY]: C.FAILED_DELIVERY,
  [S.ADDRESS_ISSUE]: C.ADDRESS_VERIFICATION,
  [S.RETURNED]: C.RETURNED,
};

function generateExceptions(rand, anchor, shipments) {
  const now = anchor.getTime();
  const candidates = [];
  const t = (iso) => new Date(iso).getTime();

  // 1. Every shipment currently in an exceptional status gets an exception.
  for (const s of shipments) {
    const category = STATUS_TO_CATEGORY[s.status];
    if (!category) continue;
    const trigger = [...s.events].reverse().find((e) => e.status === s.status);
    const ageDays = (now - t(trigger.timestamp)) / DAY;
    const resolved = s.status === S.RETURNED && ageDays > 14;
    candidates.push({ shipment: s, category, createdMs: t(trigger.timestamp), reason: trigger.description, resolved, resolveMs: resolved ? t(trigger.timestamp) + rand.float(1, 3) * DAY : null });
  }

  // 2. Stalled shipments with no scan for 36h+ → missing tracking update.
  for (const s of shipments) {
    if (!s._seed.stalled || s.status === S.DELIVERED) continue;
    const last = t(s.updatedAt);
    if (now - last < 36 * HOUR) continue;
    candidates.push({ shipment: s, category: C.MISSING_TRACKING, createdMs: last + 36 * HOUR, reason: 'No carrier scan received for 36 hours', resolved: false });
  }

  // 3. A few damage claims on recently delivered shipments.
  const delivered = shipments.filter((s) => s.status === S.DELIVERED && now - t(s.deliveredAt) < 25 * DAY && now - t(s.deliveredAt) > 6 * HOUR);
  const damagedCount = 5;
  for (let i = 0; i < damagedCount && delivered.length; i += 1) {
    const s = delivered.splice(rand.int(0, delivered.length - 1), 1)[0];
    const createdMs = Math.min(now - HOUR, t(s.deliveredAt) + rand.float(2, 20) * HOUR);
    const resolved = i >= 3;
    candidates.push({ shipment: s, category: C.DAMAGED, createdMs, reason: 'Consignee reported visible damage to cartons on receipt', resolved, resolveMs: resolved ? Math.min(now - HOUR, createdMs + rand.float(1, 3) * DAY) : null });
  }

  // 4. Fill the remainder with resolved historical incidents (most recent first).
  const historical = [];
  for (const s of shipments) {
    if (s.status !== S.DELIVERED) continue;
    s.events.forEach((e, idx) => {
      const category = STATUS_TO_CATEGORY[e.status];
      if (!category || category === C.RETURNED) return;
      const recovery = s.events[idx + 1];
      if (!recovery) return;
      historical.push({ shipment: s, category, createdMs: t(e.timestamp), reason: e.description, resolved: true, resolveMs: t(recovery.timestamp) });
    });
  }
  historical.sort((a, b) => b.createdMs - a.createdMs);
  const used = new Set(candidates.map((c) => `${c.shipment.id}:${c.category}`));
  for (const h of historical) {
    if (candidates.length >= SEED_TARGETS.exceptions) break;
    const key = `${h.shipment.id}:${h.category}`;
    if (used.has(key)) continue;
    used.add(key);
    candidates.push(h);
  }

  const chosen = candidates.slice(0, SEED_TARGETS.exceptions).sort((a, b) => a.createdMs - b.createdMs);

  return chosen.map((c, idx) => {
    const id = padId('EXC', idx + 1, 4);
    const s = c.shipment;
    const createdAt = new Date(c.createdMs).toISOString();
    const history = [{ id: `${id}-H1`, action: 'created', note: c.reason, actor: SYSTEM_ACTORS.SYSTEM, timestamp: createdAt }];
    const assign = c.resolved || rand.chance(0.7);
    const owner = rand.pick(OPS_OWNERS);
    let status = ES.OPEN;
    // Workflow steps are strictly chronological and never in the future:
    // each step happens after the previous one and no later than `ceiling`.
    const ceiling = now - 60000;
    const hasRoom = (prevMs) => ceiling - prevMs > 5 * 60000;
    let updatedMs = c.createdMs;
    let assigned = false;
    if (assign && (c.resolved || hasRoom(updatedMs))) {
      const assignedMs = Math.max(updatedMs, Math.min(ceiling, updatedMs + rand.float(0.3, 4) * HOUR));
      history.push({ id: `${id}-H2`, action: 'assigned', note: `Assigned to ${owner.name}`, actor: rand.pick(SEED_ACTORS), timestamp: new Date(assignedMs).toISOString() });
      updatedMs = assignedMs;
      assigned = true;
      if (!c.resolved && rand.chance(0.55) && hasRoom(assignedMs)) {
        const invMs = Math.min(ceiling, assignedMs + rand.float(0.2, 3) * HOUR);
        history.push({ id: `${id}-H3`, action: 'status', note: 'Status changed to Investigating', actor: owner.name, timestamp: new Date(invMs).toISOString() });
        status = ES.INVESTIGATING;
        updatedMs = invMs;
      }
    }
    let resolvedAt = null;
    let resolutionNotes = '';
    if (c.resolved) {
      const resolveMs = Math.max(updatedMs, Math.min(ceiling, Math.max(updatedMs + 30 * 60000, c.resolveMs)));
      resolvedAt = new Date(resolveMs).toISOString();
      resolutionNotes = rand.pick(RESOLUTION_NOTES[c.category]);
      history.push({ id: `${id}-H4`, action: 'resolved', note: resolutionNotes, actor: owner.name, timestamp: resolvedAt });
      status = ES.RESOLVED;
      updatedMs = resolveMs;
    }
    return {
      id,
      shipmentId: s.id,
      category: c.category,
      severity: severityFor(c.category, s.priority),
      status,
      title: `${c.category} — ${s.trackingNumber}`,
      description: `${c.reason}. ${s.customer} shipment ${s.trackingNumber} (${s.origin.city} → ${s.destination.city}, ${s.priority} priority).`,
      ownerId: assigned ? owner.id : null,
      createdAt,
      updatedAt: new Date(updatedMs).toISOString(),
      resolvedAt,
      resolutionNotes,
      history,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Activity                                                           */
/* ------------------------------------------------------------------ */

function generateActivity(anchor, shipments, exceptions, carriers) {
  const now = anchor.getTime();
  const items = [];
  const carrierName = (id) => carriers.find((c) => c.id === id)?.name ?? id;
  const add = (type, entityType, entityId, entityLabel, description, timestamp, actor) =>
    items.push({ type, entityType, entityId, entityLabel, description, timestamp, actor });

  for (const s of shipments) {
    add(A.SHIPMENT_CREATED, 'shipment', s.id, s.trackingNumber,
      `Created shipment for ${s.customer} (${s.origin.city} → ${s.destination.city}) with ${carrierName(s.carrierId)}`,
      s.createdAt, s._seed.creator);
    let prev = S.CREATED;
    for (const e of s.events) {
      if (e.type !== 'status' || e.status === S.CREATED) continue;
      if (now - new Date(e.timestamp).getTime() <= 14 * DAY) {
        add(A.STATUS_CHANGED, 'shipment', s.id, s.trackingNumber, `Status changed from ${prev} to ${e.status}`, e.timestamp, e.actor);
      }
      prev = e.status;
    }
  }

  for (const x of exceptions) {
    const s = shipments.find((sh) => sh.id === x.shipmentId);
    for (const h of x.history) {
      if (h.action === 'created') add(A.EXCEPTION_CREATED, 'exception', x.id, x.id, `${x.severity} ${x.category.toLowerCase()} raised for ${s.trackingNumber}`, h.timestamp, h.actor);
      if (h.action === 'assigned') add(A.EXCEPTION_ASSIGNED, 'exception', x.id, x.id, `${h.note}`, h.timestamp, h.actor);
      if (h.action === 'status') add(A.EXCEPTION_UPDATED, 'exception', x.id, x.id, h.note, h.timestamp, h.actor);
      if (h.action === 'resolved') add(A.EXCEPTION_RESOLVED, 'exception', x.id, x.id, `Resolved: ${h.note}`, h.timestamp, h.actor);
    }
  }

  const suspended = carriers.find((c) => c.status === 'Suspended');
  if (suspended) {
    add(A.CARRIER_STATUS_CHANGED, 'carrier', suspended.id, suspended.name, `${suspended.name} status changed from Probation to Suspended after repeated SLA breaches`,
      new Date(now - 30 * DAY).toISOString(), 'Daniel Okafor');
  }
  const probation = carriers.find((c) => c.status === 'Probation');
  if (probation) {
    add(A.CARRIER_STATUS_CHANGED, 'carrier', probation.id, probation.name, `${probation.name} status changed from Active to Probation pending performance review`,
      new Date(now - 18 * DAY).toISOString(), 'Daniel Okafor');
  }

  items.sort((a, b) => (a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0));
  const withIds = items.map((it, i) => ({ id: padId('ACT', i + 1, 6), ...it }));
  return withIds.reverse().slice(0, SEED_TARGETS.maxActivity);
}

/* ------------------------------------------------------------------ */

/**
 * Generate the complete, relationally consistent demo dataset.
 * Deterministic for a given (seed, anchor) pair. `anchor` is the moment the
 * dataset is generated; dates are laid out relative to it so the demo always
 * looks current, and the result is persisted so it stays stable across sessions.
 */
export function generateSeedData({ seed = DEFAULT_SEED, anchor = new Date() } = {}) {
  const rand = createRandom(seed);
  const carriers = generateCarriers();
  const shipments = generateShipments(rand, anchor, carriers);
  const exceptions = generateExceptions(rand, anchor, shipments);
  const activity = generateActivity(anchor, shipments, exceptions, carriers);
  // Strip generator-only metadata before handing data to the app.
  const cleanShipments = shipments.map(({ _seed, ...s }) => s);
  return {
    carriers,
    shipments: cleanShipments,
    exceptions,
    activity,
    meta: { seed, generatedAt: anchor.toISOString() },
  };
}
