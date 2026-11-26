import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Database, Download, Play, RefreshCcw, RotateCcw, Shuffle, Square, UserRound } from 'lucide-react';
import { useAuth } from '../auth/hooks/useAuth';
import { PageHeader } from '../shared/PageHeader';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SegmentedControl } from '../../components/ui/Controls';
import { SelectInput, Switch } from '../../components/ui/FormField';
import { ConfirmDialog } from '../../components/ui/Modal';
import { useActivity, useCarriers, useExceptions, useOpsDispatch, useShipments, useUI } from '../../context/hooks';
import { resetData, setLiveMode, updatePreferences } from '../../reducers/actions';
import { DASHBOARD_WIDGETS, DATE_PRESETS, SHIPMENT_COLUMNS } from '../../data/constants';
import { DEFAULT_SEED, generateSeedData } from '../../data/generators/generateSeedData';
import { SCHEMA_VERSION } from '../../reducers/initialState';
import { STORAGE_KEY, serializeState, storageSize } from '../../services/storage';
import { downloadFile, timestampedName } from '../../services/download';
import { formatDateTime } from '../../utils/dates';
import { formatNumber } from '../../utils/format';
import { useToast } from '../../components/ui/Toast';

function Section({ id, title, description, children }) {
  return (
    <Card id={id}>
      <CardHeader title={title} subtitle={description} />
      <div className="card__body stack" style={{ gap: 16 }}>{children}</div>
    </Card>
  );
}

/** Identity comes from the signed-in user; edit-free here, with a link to the full profile. */
function AccountSummary() {
  const { currentUser, session } = useAuth();
  if (!currentUser) return null;
  return (
    <div className="row row--between row--wrap" style={{ gap: 16 }}>
      <div className="row" style={{ gap: 14 }}>
        <span className="avatar avatar--xl" aria-hidden="true">{currentUser.initials}</span>
        <div>
          <div style={{ fontWeight: 600, fontSize: 15 }}>{currentUser.name}</div>
          <div className="muted">{currentUser.email} · {currentUser.role}</div>
          <div className="subtle" style={{ fontSize: 12, marginTop: 2 }}>
            Demo account · {session?.persistence === 'local' ? 'remembered on this device' : 'this browser session only'} · used as the actor on activity records
          </div>
        </div>
      </div>
      <Link to="/profile" className="btn">
        <UserRound size={15} aria-hidden="true" /> View profile
      </Link>
    </div>
  );
}

export default function SettingsPage() {
  const { preferences: p, live, meta, notifications } = useUI();
  const { carriers } = useCarriers();
  const { shipments } = useShipments();
  const { exceptions } = useExceptions();
  const activity = useActivity();
  const dispatch = useOpsDispatch();
  const toast = useToast();
  const location = useLocation();
  const dataRef = useRef(null);
  const [confirm, setConfirm] = useState(null);
  const [seed, setSeed] = useState(String((meta.seed ?? DEFAULT_SEED) + 1));
  const set = (patch) => dispatch(updatePreferences(patch));
  const [bytes, setBytes] = useState(() => storageSize());

  useEffect(() => {
    const t = setTimeout(() => setBytes(storageSize()), 500);
    return () => clearTimeout(t);
  }, [shipments, exceptions, activity, p]);

  useEffect(() => {
    if (location.hash === '#data') dataRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [location.hash]);

  const seedNumber = Number(seed);
  const seedValid = Number.isInteger(seedNumber) && seedNumber > 0 && seedNumber < 2 ** 31;

  const runReset = () => {
    if (confirm === 'reset') {
      dispatch(resetData(generateSeedData({ seed: DEFAULT_SEED }), 'reset'));
      toast.success('Demo data reset', 'The original seeded dataset has been restored.');
    } else if (confirm === 'regenerate') {
      dispatch(resetData(generateSeedData({ seed: seedNumber }), 'regenerate'));
      toast.success('Demo data regenerated', `Seed ${seedNumber}`);
    }
    setConfirm(null);
  };

  return (
    <div className="page">
      <PageHeader title="Settings" description="Workspace preferences are stored locally in this browser." />

      <div className="settings-grid">
        <Section title="Account" description="Signed-in identity for this browser.">
          <AccountSummary />
        </Section>

        <Section title="Appearance" description="Dark is the default theme.">
          <div className="row row--between row--wrap">
            <span style={{ fontWeight: 500 }}>Theme</span>
            <SegmentedControl label="Theme" value={p.theme} onChange={(theme) => set({ theme })} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'System' }]} />
          </div>
          <div className="row row--between row--wrap">
            <span style={{ fontWeight: 500 }}>Table density</span>
            <SegmentedControl label="Density" value={p.density} onChange={(density) => set({ density })} options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} />
          </div>
          <Switch label="Reduce motion" description="Disable non-essential animation." checked={p.reduceMotion} onChange={(reduceMotion) => set({ reduceMotion })} />
        </Section>

        <Section title="Notifications" description="Choose which events reach the notification center.">
          <Switch label="Critical" description="Critical-severity exceptions" checked={p.notifications.critical} onChange={(v) => set({ notifications: { critical: v } })} />
          <Switch label="Warnings" description="High-severity exceptions, carrier suspensions, undo conflicts" checked={p.notifications.warning} onChange={(v) => set({ notifications: { warning: v } })} />
          <Switch label="Success" description="Imports, resolutions, data resets" checked={p.notifications.success} onChange={(v) => set({ notifications: { success: v } })} />
          <Switch label="Info" description="Lower-severity exceptions" checked={p.notifications.info} onChange={(v) => set({ notifications: { info: v } })} />
        </Section>

        <Section title="Tables" description="Defaults for the shipments table.">
          <SelectInput label="Rows per page" value={String(p.table.pageSize)} onChange={(e) => set({ table: { pageSize: Number(e.target.value) } })} options={['10', '25', '50', '100']} />
          <div className="stack" style={{ gap: 8 }}>
            <span className="field__label">Visible columns</span>
            <div className="check-grid">
              {SHIPMENT_COLUMNS.map((c) => (
                <label key={c.key} className="check-row">
                  <input
                    type="checkbox"
                    className="checkbox"
                    disabled={c.required}
                    checked={c.required || p.table.visibleColumns.includes(c.key)}
                    onChange={(e) => set({ table: { visibleColumns: e.target.checked ? [...p.table.visibleColumns, c.key] : p.table.visibleColumns.filter((k) => k !== c.key) } })}
                  />
                  {c.label}
                </label>
              ))}
            </div>
          </div>
        </Section>

        <Section title="Dashboard" description="Customise the Command Center.">
          <SelectInput label="Default date range" value={p.dashboard.defaultRange} onChange={(e) => set({ dashboard: { defaultRange: e.target.value } })} options={DATE_PRESETS.map((d) => ({ value: d.key, label: d.description }))} />
          <div className="stack" style={{ gap: 8 }}>
            <span className="field__label">Widgets</span>
            <div className="check-grid">
              {DASHBOARD_WIDGETS.map((w) => (
                <label key={w.key} className="check-row">
                  <input type="checkbox" className="checkbox" checked={p.dashboard.widgets[w.key]} onChange={(e) => set({ dashboard: { widgets: { [w.key]: e.target.checked } } })} />
                  {w.label}
                </label>
              ))}
            </div>
          </div>
        </Section>

        <Section title="Simulated live mode" description="Periodically advances selected active shipments. All updates are generated locally and labelled “Simulated”.">
          <SelectInput label="Update interval" value={String(p.live.intervalMs)} onChange={(e) => set({ live: { intervalMs: Number(e.target.value) } })} options={[{ value: '2000', label: 'Every 2 seconds' }, { value: '4000', label: 'Every 4 seconds' }, { value: '8000', label: 'Every 8 seconds' }, { value: '15000', label: 'Every 15 seconds' }]} />
          <div className="row">
            {live.running ? (
              <Button icon={Square} onClick={() => dispatch(setLiveMode(false))}>Stop live mode</Button>
            ) : (
              <Button variant="primary" icon={Play} onClick={() => dispatch(setLiveMode(true))}>Start live mode</Button>
            )}
            <span className="subtle">{live.running ? `Running · ${live.tick} simulated updates this session` : 'Stopped'}</span>
          </div>
        </Section>
      </div>

      <div ref={dataRef} id="data">
        <Section title="Data management" description="Everything is stored in this browser's localStorage. There is no backend.">
          <dl className="dl data-dl">
            <dt>Schema version</dt>
            <dd>v{SCHEMA_VERSION} <span className="subtle">(key “{STORAGE_KEY}”)</span></dd>
            <dt>Dataset</dt>
            <dd>{formatNumber(shipments.length)} shipments · {formatNumber(exceptions.length)} exceptions · {formatNumber(activity.length)} activity events</dd>
            <dt>Seed</dt>
            <dd>{meta.seed ?? '—'} · generated {meta.generatedAt ? formatDateTime(meta.generatedAt) : '—'}</dd>
            <dt>Storage used</dt>
            <dd>{bytes ? `${(bytes / 1024).toFixed(0)} KB` : '—'}</dd>
          </dl>
          <div className="data-actions">
            <div className="data-action">
              <div>
                <strong>Reset demo data</strong>
                <p className="subtle">Restore the original seeded dataset (seed {DEFAULT_SEED}). Your preferences are kept.</p>
              </div>
              <Button icon={RotateCcw} onClick={() => setConfirm('reset')}>Reset data</Button>
            </div>
            <div className="data-action">
              <div style={{ flex: 1 }}>
                <strong>Regenerate demo data</strong>
                <p className="subtle">Generate a different, still relationally consistent dataset from a new seed.</p>
              </div>
              <div className="row">
                <input className="input input--sm" style={{ width: 110 }} value={seed} onChange={(e) => setSeed(e.target.value.replace(/\D/g, ''))} aria-label="Seed" inputMode="numeric" />
                <Button icon={Shuffle} size="sm" variant="ghost" onClick={() => setSeed(String(Math.floor(Math.random() * 99999) + 1))} aria-label="Random seed" title="Random seed" />
                <Button icon={RefreshCcw} disabled={!seedValid} onClick={() => setConfirm('regenerate')}>Regenerate</Button>
              </div>
            </div>
            <div className="data-action">
              <div>
                <strong>Export backup</strong>
                <p className="subtle">Download the full persisted document as JSON.</p>
              </div>
              <Button
                icon={Download}
                onClick={() => {
                  const doc = serializeState({ shipments, exceptions, carriers, activity, ui: { preferences: p, notifications }, meta });
                  downloadFile(JSON.stringify(doc, null, 2), timestampedName('opsgrid-backup', 'json'), 'application/json');
                }}
              >
                Export JSON
              </Button>
            </div>
          </div>
        </Section>
      </div>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm === 'reset' ? 'Reset all demo data?' : `Regenerate data with seed ${seed}?`}
        description="All shipments, exceptions and activity will be replaced, and undo history will be cleared. This cannot be undone."
        confirmLabel={confirm === 'reset' ? 'Reset data' : 'Regenerate'}
        onCancel={() => setConfirm(null)}
        onConfirm={runReset}
      >
        <div className="callout callout--warning">
          <Database size={16} aria-hidden="true" />
          <span>Preferences (theme, profile, table settings) are kept.</span>
        </div>
      </ConfirmDialog>
    </div>
  );
}
