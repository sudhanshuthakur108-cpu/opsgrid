import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { NAV_ITEMS } from '../app/navigation';
import { useOpsDispatch, useUI } from '../context/hooks';
import { redo, setCommandPalette, setShortcutsHelp, toggleSidebar, undo } from '../reducers/actions';

const isTyping = (el) => {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

const dialogOpen = () => Boolean(document.querySelector('[aria-modal="true"]'));

/**
 * Application-wide keyboard shortcuts. A single listener is registered and
 * cleaned up on unmount; state it needs is read through a ref so the
 * listener never has to be re-bound.
 */
export function useGlobalShortcuts() {
  const navigate = useNavigate();
  const dispatch = useOpsDispatch();
  const { commandPaletteOpen } = useUI();
  const state = useRef({ paletteOpen: commandPaletteOpen, pendingG: false, gTimer: null });
  state.current.paletteOpen = commandPaletteOpen;

  useEffect(() => {
    const s = state.current;
    const onKey = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'k') {
        e.preventDefault();
        dispatch(setCommandPalette(!s.paletteOpen));
        return;
      }
      if (e.defaultPrevented || isTyping(e.target) || dialogOpen()) return;

      if (mod && key === 'z') {
        e.preventDefault();
        dispatch(e.shiftKey ? redo() : undo());
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        dispatch(redo());
        return;
      }
      if (mod && key === 'b') {
        e.preventDefault();
        dispatch(toggleSidebar());
        return;
      }
      if (mod || e.altKey) return;

      if (s.pendingG) {
        s.pendingG = false;
        clearTimeout(s.gTimer);
        const target = NAV_ITEMS.find((n) => n.shortcut === key);
        if (target) {
          e.preventDefault();
          navigate(target.path);
        }
        return;
      }
      if (key === 'g') {
        s.pendingG = true;
        s.gTimer = setTimeout(() => {
          s.pendingG = false;
        }, 1200);
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        dispatch(setShortcutsHelp(true));
        return;
      }
      if (key === 'n') {
        e.preventDefault();
        navigate('/shipments?new=1');
        return;
      }
      if (e.key === '/') {
        const search = document.querySelector('[data-page-search] input');
        if (search) {
          e.preventDefault();
          search.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearTimeout(s.gTimer);
    };
  }, [dispatch, navigate]);
}
