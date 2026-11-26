import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { NAV_ITEMS } from '../../app/navigation';
import { useShipments } from '../../context/hooks';

export function Breadcrumbs() {
  const { pathname } = useLocation();
  const { byId } = useShipments();
  const [first, second] = pathname.split('/').filter(Boolean);
  const nav = NAV_ITEMS.find((n) => n.path === `/${first}`);

  const crumbs = [{ label: 'OPSGRID', to: '/dashboard' }];
  if (nav) crumbs.push({ label: nav.label, to: nav.path });
  else if (first === 'profile') crumbs.push({ label: 'My Profile', to: '/profile' });
  else crumbs.push({ label: 'Not found' });
  if (first === 'shipments' && second) crumbs.push({ label: byId.get(second)?.trackingNumber ?? second });

  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={`${c.label}-${i}`}>
              {i > 0 && <ChevronRight size={13} aria-hidden="true" className="subtle" />}
              {last || !c.to ? <span aria-current={last ? 'page' : undefined}>{c.label}</span> : <Link to={c.to}>{c.label}</Link>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
