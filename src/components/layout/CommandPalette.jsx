import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CornerDownLeft,
  Download,
  Keyboard,
  LogOut,
  UserRound,
  Moon,
  Package,
  PanelLeft,
  Play,
  Plus,
  Redo2,
  Search,
  Square,
  Truck,
  Undo2,
  Upload,
} from 'lucide-react';
import { NAV_ITEMS } from '../../app/navigation';
import { useCarriers, useExceptions, useHistoryState, useOpsDispatch, useShipments, useUI } from '../../context/hooks';
import { redo, setCommandPalette, setLiveMode, setShortcutsHelp, toggleSidebar, undo, updatePreferences } from '../../reducers/actions';
import { exportShipmentsCsv } from '../../features/shipments/exportShipments';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useResolvedTheme } from '../../hooks/useResolvedTheme';
import { useAuth } from '../../features/auth/hooks/useAuth';

const norm = (s) => String(s ?? '').toLowerCase();

/** Score a candidate: prefix match beats substring; null = no match. */
function score(query, ...fields) {
  let best = null;
  for (const f of fields) {
    const v = norm(f);
    if (!v) continue;
    if (v.startsWith(query)) best = Math.max(best ?? 0, 3);
    else if (v.includes(query)) best = Math.max(best ?? 0, 1);
  }
  return best;
}

function PaletteInner() {
  const navigate = useNavigate();
  const dispatch = useOpsDispatch();
  const { shipments } = useShipments();
  const { exceptions } = useExceptions();
  const { carriers, byId: carriersById } = useCarriers();
  const { live } = useUI();
  const history = useHistoryState();
  const theme = useResolvedTheme();
  const { logout } = useAuth();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const panelRef = useRef(null);
  const listRef = useRef(null);
  useFocusTrap(panelRef, true);

  const close = () => dispatch(setCommandPalette(false));

  const groups = useMemo(() => {
    const q = norm(query.trim());
    const pages = NAV_ITEMS.filter((n) => !q || score(q, n.label, n.description) !== null).map((n) => ({
      id: `page:${n.path}`,
      icon: n.icon,
      title: n.label,
      subtitle: n.description,
      run: () => navigate(n.path),
    }));

    const commands = [
      { id: 'cmd:new', icon: Plus, title: 'Create shipment', subtitle: 'Open the new shipment form', run: () => navigate('/shipments?new=1') },
      { id: 'cmd:import', icon: Upload, title: 'Import shipments from CSV', subtitle: 'Validate and preview before importing', run: () => navigate('/shipments?import=1') },
      { id: 'cmd:export', icon: Download, title: 'Export all shipments to CSV', subtitle: `${shipments.length} shipments`, run: () => exportShipmentsCsv({ shipments, carriers, dispatch, scope: 'command palette' }) },
      live.running
        ? { id: 'cmd:live', icon: Square, title: 'Stop simulated live mode', subtitle: 'Halt automatic simulated updates', run: () => dispatch(setLiveMode(false)) }
        : { id: 'cmd:live', icon: Play, title: 'Start simulated live mode', subtitle: 'Periodically advance selected shipments (simulated)', run: () => dispatch(setLiveMode(true)) },
      { id: 'cmd:theme', icon: Moon, title: `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`, subtitle: 'Appearance', run: () => dispatch(updatePreferences({ theme: theme === 'dark' ? 'light' : 'dark' })) },
      { id: 'cmd:sidebar', icon: PanelLeft, title: 'Toggle sidebar', subtitle: 'Collapse or expand navigation', run: () => dispatch(toggleSidebar()) },
      history.canUndo && { id: 'cmd:undo', icon: Undo2, title: `Undo: ${history.undoLabel}`, subtitle: 'Revert the last shipment / exception change', run: () => dispatch(undo()) },
      history.canRedo && { id: 'cmd:redo', icon: Redo2, title: `Redo: ${history.redoLabel}`, subtitle: 'Re-apply the last undone change', run: () => dispatch(redo()) },
      { id: 'cmd:profile', icon: UserRound, title: 'My profile', subtitle: 'Account and session details', run: () => navigate('/profile') },
      { id: 'cmd:logout', icon: LogOut, title: 'Sign out', subtitle: 'End the demo session on this browser', run: () => logout() },
      { id: 'cmd:keys', icon: Keyboard, title: 'Keyboard shortcuts', subtitle: 'Show all shortcuts', run: () => dispatch(setShortcutsHelp(true)) },
    ].filter((c) => c && (!q || score(q, c.title, c.subtitle) !== null));

    const out = [];
    if (q.length >= 2) {
      const matchedShipments = shipments
        .map((s) => ({ s, sc: score(q, s.trackingNumber, s.id, s.customer, s.reference, s.origin.city, s.destination.city) }))
        .filter((m) => m.sc !== null)
        .sort((a, b) => b.sc - a.sc)
        .slice(0, 6)
        .map(({ s }) => ({
          id: `shp:${s.id}`,
          icon: Package,
          title: `${s.trackingNumber} · ${s.customer}`,
          subtitle: `${s.status} · ${s.origin.city} → ${s.destination.city} · ${carriersById.get(s.carrierId)?.name ?? ''}`,
          run: () => navigate(`/shipments/${s.id}`),
        }));
      if (matchedShipments.length) out.push({ label: 'Shipments', items: matchedShipments });

      const shipmentsById = new Map(shipments.map((s) => [s.id, s]));
      const matchedExceptions = exceptions
        .filter((x) => score(q, x.id, x.category, shipmentsById.get(x.shipmentId)?.trackingNumber) !== null)
        .slice(0, 4)
        .map((x) => ({
          id: `exc:${x.id}`,
          icon: AlertTriangle,
          title: `${x.id} · ${x.category}`,
          subtitle: `${x.status} · ${x.severity} · ${shipmentsById.get(x.shipmentId)?.trackingNumber ?? ''}`,
          run: () => navigate(`/exceptions?selected=${x.id}`),
        }));
      if (matchedExceptions.length) out.push({ label: 'Exceptions', items: matchedExceptions });

      const matchedCarriers = carriers
        .filter((c) => score(q, c.name, c.code) !== null)
        .slice(0, 3)
        .map((c) => ({ id: `car:${c.id}`, icon: Truck, title: c.name, subtitle: `${c.code} · ${c.mode} · ${c.status}`, run: () => navigate(`/carriers?carrier=${c.id}`) }));
      if (matchedCarriers.length) out.push({ label: 'Carriers', items: matchedCarriers });
    }
    if (pages.length) out.push({ label: 'Pages', items: pages });
    if (commands.length) out.push({ label: 'Commands', items: commands });
    return out;
  }, [query, shipments, exceptions, carriers, carriersById, navigate, dispatch, live.running, theme, history, logout]);

  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const execute = (item) => {
    if (!item) return;
    close();
    item.run();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (flat.length ? (a + 1) % flat.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (flat.length ? (a - 1 + flat.length) % flat.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      execute(flat[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  let index = -1;
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div ref={panelRef} className="palette" role="dialog" aria-modal="true" aria-label="Command palette" onKeyDown={onKeyDown}>
        <div className="palette__input">
          <Search size={18} aria-hidden="true" />
          <input
            data-autofocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search shipments, exceptions, carriers, pages or commands…"
            aria-label="Command palette search"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={flat[active] ? `palette-item-${active}` : undefined}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="palette__list" id="palette-list" role="listbox" ref={listRef} aria-label="Results">
          {flat.length === 0 && (
            <div className="empty empty--compact">
              <h3>No results for “{query}”</h3>
              <p>Try a tracking number (e.g. OG…), customer, city, exception ID or carrier code.</p>
            </div>
          )}
          {groups.map((g) => (
            <div key={g.label} role="group" aria-label={g.label}>
              <div className="palette__group">{g.label}</div>
              {g.items.map((item) => {
                index += 1;
                const i = index;
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    id={`palette-item-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={i === active}
                    className="palette__item"
                    onMouseMove={() => i !== active && setActive(i)}
                    onClick={() => execute(item)}
                  >
                    <span className="palette__item-icon">
                      <Icon size={14} aria-hidden="true" />
                    </span>
                    <span className="palette__item-text">
                      <strong>{item.title}</strong>
                      <span>{item.subtitle}</span>
                    </span>
                    {i === active && <ArrowRight size={14} className="subtle" aria-hidden="true" />}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="palette__footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd><CornerDownLeft size={11} /></kbd> select</span>
          <span><kbd>Esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}

export function CommandPalette() {
  const { commandPaletteOpen } = useUI();
  if (!commandPaletteOpen) return null;
  return createPortal(<PaletteInner />, document.body);
}
