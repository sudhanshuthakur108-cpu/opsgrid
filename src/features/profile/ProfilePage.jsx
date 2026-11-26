import { Link } from 'react-router-dom';
import { LogOut, Settings, ShieldAlert } from 'lucide-react';
import { PageHeader } from '../shared/PageHeader';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../auth/hooks/useAuth';
import { formatDateTime, formatRelative } from '../../utils/dates';
import { useNow } from '../../hooks/useNow';
import { useToast } from '../../components/ui/Toast';

const METHOD = {
  demo: 'One-click demo sign-in',
  password: 'Email and password',
  signup: 'New account registration',
};
const ACCOUNT_TYPE = {
  demo: 'Demo Account · shared demo identity',
  local: 'Demo Account · registered in this browser',
};

export default function ProfilePage() {
  const { currentUser, session, logout } = useAuth();
  const toast = useToast();
  const now = useNow();
  if (!currentUser) return null;

  return (
    <div className="page">
      <PageHeader
        title="My Profile"
        description="Your OPSGRID identity and current session."
        actions={
          <>
            <Link to="/settings" className="btn">
              <Settings size={15} aria-hidden="true" /> Account settings
            </Link>
            <Button
              icon={LogOut}
              onClick={async () => {
                await logout();
                toast.info('Signed out', 'Your demo session has been cleared from this browser.');
              }}
            >
              Logout
            </Button>
          </>
        }
      />

      <div className="grid grid--main-side">
        <Card>
          <div className="card__body stack" style={{ gap: 20 }}>
            <div className="profile-hero">
              <span className="avatar avatar--xl" aria-hidden="true">{currentUser.initials}</span>
              <div>
                <h2 style={{ fontSize: 20 }}>{currentUser.name}</h2>
                <p className="muted">{currentUser.role}</p>
                <span className="badge badge--sim" style={{ marginTop: 6 }}>Demo account</span>
              </div>
            </div>
            <dl className="dl">
              <dt>Full name</dt>
              <dd>{currentUser.name}</dd>
              <dt>Email</dt>
              <dd>{currentUser.email}</dd>
              <dt>Role</dt>
              <dd>{currentUser.role}</dd>
              <dt>Account type</dt>
              <dd>{ACCOUNT_TYPE[currentUser.accountType] ?? 'Demo Account'}</dd>
              <dt>User ID</dt>
              <dd className="mono">{currentUser.id}</dd>
            </dl>
          </div>
        </Card>

        <div className="stack" style={{ gap: 16 }}>
          <Card>
            <CardHeader title="Session" subtitle="Stored in this browser only" />
            <div className="card__body">
              <dl className="dl">
                <dt>Signed in via</dt>
                <dd>{METHOD[session?.method] ?? '—'}</dd>
                <dt>Started</dt>
                <dd>{session ? `${formatDateTime(session.startedAt)} (${formatRelative(session.startedAt, now)})` : '—'}</dd>
                <dt>Persistence</dt>
                <dd>{session?.persistence === 'local' ? 'Remembered on this device' : 'This browser session only'}</dd>
                <dt>Expires</dt>
                <dd>{session?.expiresAt ? formatDateTime(session.expiresAt) : 'When the browser session ends'}</dd>
              </dl>
            </div>
          </Card>
          <div className="callout callout--warning">
            <ShieldAlert size={16} aria-hidden="true" />
            <span>
              This is frontend-only demo authentication. Session data lives in browser storage and can be edited by anyone with access
              to this browser — it is not production security. No passwords or tokens are stored.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
