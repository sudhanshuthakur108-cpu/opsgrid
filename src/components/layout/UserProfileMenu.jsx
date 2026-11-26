import { useNavigate } from 'react-router-dom';
import { ChevronDown, Keyboard, LogOut, Moon, Settings, Sun, UserRound } from 'lucide-react';
import { Popover, MenuItem } from '../ui/Popover';
import { useOpsDispatch } from '../../context/hooks';
import { setShortcutsHelp, updatePreferences } from '../../reducers/actions';
import { useResolvedTheme } from '../../hooks/useResolvedTheme';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { useToast } from '../ui/Toast';

/** Top-bar identity + account menu for the signed-in user. */
export function UserProfileMenu() {
  const { currentUser, logout } = useAuth();
  const dispatch = useOpsDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const theme = useResolvedTheme();
  if (!currentUser) return null;

  return (
    <Popover
      label="Account menu"
      panelClassName="user-menu__panel"
      trigger={({ props }) => (
        <button type="button" className="user-menu__trigger" aria-label={`Account menu for ${currentUser.name}`} {...props}>
          <span className="avatar">{currentUser.initials}</span>
          <span className="user-menu__id">
            <strong>{currentUser.name}</strong>
            <span>{currentUser.role}</span>
          </span>
          <ChevronDown size={14} className="user-menu__chevron subtle" aria-hidden="true" />
        </button>
      )}
    >
      {({ close }) => {
        const run = (fn) => () => {
          close();
          fn();
        };
        return (
          <div role="menu">
            <div className="user-menu__head">
              <span className="avatar">{currentUser.initials}</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{currentUser.name}</div>
                <div className="subtle" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis' }}>{currentUser.email}</div>
                <span className="badge badge--sim" style={{ marginTop: 4 }}>Demo account</span>
              </div>
            </div>
            <div className="menu-sep" />
            <MenuItem icon={UserRound} onClick={run(() => navigate('/profile'))}>My Profile</MenuItem>
            <MenuItem icon={Settings} onClick={run(() => navigate('/settings'))}>Account Settings</MenuItem>
            <MenuItem icon={theme === 'dark' ? Sun : Moon} onClick={run(() => dispatch(updatePreferences({ theme: theme === 'dark' ? 'light' : 'dark' })))}>
              {theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </MenuItem>
            <MenuItem icon={Keyboard} onClick={run(() => dispatch(setShortcutsHelp(true)))}>Keyboard shortcuts</MenuItem>
            <div className="menu-sep" />
            <MenuItem
              icon={LogOut}
              danger
              onClick={run(async () => {
                await logout();
                toast.info('Signed out', 'Your demo session has been cleared from this browser.');
              })}
            >
              Logout
            </MenuItem>
          </div>
        );
      }}
    </Popover>
  );
}
