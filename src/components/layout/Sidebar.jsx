import { memo } from 'react';
import { NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { NAV_ITEMS } from '../../app/navigation';
import { useExceptions, useOpsDispatch, usePreferences } from '../../context/hooks';
import { toggleSidebar } from '../../reducers/actions';

export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="var(--elevated)" />
      <rect x="7" y="7" width="7.5" height="7.5" rx="1.6" fill="#3B82F6" />
      <rect x="17.5" y="7" width="7.5" height="7.5" rx="1.6" fill="#3B82F6" opacity=".5" />
      <rect x="7" y="17.5" width="7.5" height="7.5" rx="1.6" fill="#3B82F6" opacity=".5" />
      <rect x="17.5" y="17.5" width="7.5" height="7.5" rx="1.6" fill="#3B82F6" />
    </svg>
  );
}

export const Sidebar = memo(function Sidebar({ onNavigate }) {
  const { openCount } = useExceptions();
  const { sidebarCollapsed } = usePreferences();
  const dispatch = useOpsDispatch();
  let lastSection = null;

  return (
    <aside className="sidebar" aria-label="Primary">
      <div className="sidebar__brand">
        <BrandMark />
        <div className="brand-text">
          <strong>OPSGRID</strong>
          <span>Logistics Operations. One Command Center.</span>
        </div>
      </div>
      <nav className="sidebar__nav">
        {NAV_ITEMS.map((item) => {
          const header = item.section !== lastSection ? item.section : null;
          lastSection = item.section;
          const Icon = item.icon;
          return (
            <div key={item.path} style={{ display: 'contents' }}>
              {header && <div className="sidebar__section">{header}</div>}
              <NavLink to={item.path} className="nav-link" onClick={onNavigate} title={sidebarCollapsed ? item.label : undefined}>
                <Icon size={17} aria-hidden="true" />
                <span>{item.label}</span>
                {item.path === '/exceptions' && openCount > 0 && (
                  <em className="nav-link__count" aria-label={`${openCount} open exceptions`} style={{ fontStyle: 'normal' }}>
                    {openCount}
                  </em>
                )}
              </NavLink>
            </div>
          );
        })}
      </nav>
      <div className="sidebar__footer">
        <button type="button" className="nav-link topbar__collapse" style={{ width: '100%', border: 0, background: 'none' }} onClick={() => dispatch(toggleSidebar())} aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {sidebarCollapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
          <span className="sidebar__footer-label">Collapse</span>
        </button>
      </div>
    </aside>
  );
});
