import { Link, useLocation } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { NAV_ITEMS } from '../app/navigation';

export default function NotFoundPage() {
  const { pathname } = useLocation();
  useDocumentTitle('Page not found');
  return (
    <div className="page">
      <div className="card not-found">
        <span className="empty__icon" style={{ width: 52, height: 52 }}>
          <Compass size={24} aria-hidden="true" />
        </span>
        <p className="not-found__code">404</p>
        <h1>This route isn&apos;t on the map</h1>
        <p className="muted">
          Nothing lives at <code>{pathname}</code>. Check the address or jump to a module below.
        </p>
        <div className="row row--wrap" style={{ justifyContent: 'center' }}>
          <Link to="/dashboard" className="btn btn--primary">Go to Command Center</Link>
          {NAV_ITEMS.slice(1, 5).map((n) => (
            <Link key={n.path} to={n.path} className="btn">{n.label}</Link>
          ))}
        </div>
      </div>
    </div>
  );
}
