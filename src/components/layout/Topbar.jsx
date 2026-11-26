import { Menu, Play, Redo2, Search, Square, Undo2 } from 'lucide-react';
import { Breadcrumbs } from './Breadcrumbs';
import { NotificationCenter } from './NotificationCenter';
import { UserProfileMenu } from './UserProfileMenu';
import { IconButton } from '../ui/Button';
import { useHistoryState, useOpsDispatch, useUI } from '../../context/hooks';
import { redo, setCommandPalette, setLiveMode, undo } from '../../reducers/actions';
import { useToast } from '../ui/Toast';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '');
export const MOD_LABEL = isMac ? '⌘' : 'Ctrl';

export function Topbar({ onOpenDrawer }) {
  const dispatch = useOpsDispatch();
  const { live } = useUI();
  const history = useHistoryState();
  const toast = useToast();

  return (
    <header className="topbar">
      <IconButton icon={Menu} label="Open navigation" className="topbar__menu" onClick={onOpenDrawer} />
      <Breadcrumbs />
      <div className="topbar__spacer" />
      <button type="button" className="search-trigger" onClick={() => dispatch(setCommandPalette(true))} aria-label="Search and commands">
        <Search size={15} aria-hidden="true" />
        <span>Search shipments, pages…</span>
        <kbd>{MOD_LABEL} K</kbd>
      </button>
      <div className="topbar__actions">
        {live.running ? (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              dispatch(setLiveMode(false));
              toast.info('Live simulation stopped');
            }}
            aria-label="Stop simulated live mode"
            title="Simulated data — click to stop"
          >
            <span className="live-pill">
              <span className="live-dot" aria-hidden="true" />
              <span>Simulated live</span>
            </span>
            <Square size={12} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              dispatch(setLiveMode(true));
              toast.info('Live simulation started', 'Selected shipments will advance automatically. All updates are simulated.');
            }}
            title="Start simulated live updates"
          >
            <Play size={13} aria-hidden="true" />
            <span className="hide-sm">Live mode</span>
          </button>
        )}
        <span className="topbar__divider" />
        <span className="topbar__history row" style={{ gap: 2 }}>
          <IconButton icon={Undo2} label={history.canUndo ? `Undo: ${history.undoLabel} (${MOD_LABEL}+Z)` : 'Nothing to undo'} disabled={!history.canUndo} onClick={() => dispatch(undo())} />
          <IconButton icon={Redo2} label={history.canRedo ? `Redo: ${history.redoLabel} (${MOD_LABEL}+Shift+Z)` : 'Nothing to redo'} disabled={!history.canRedo} onClick={() => dispatch(redo())} />
        </span>
        <span className="topbar__divider" />
        <NotificationCenter />
        <UserProfileMenu />
      </div>
    </header>
  );
}
