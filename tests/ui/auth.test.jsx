import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/app/App';
import { renderApp } from './renderApp';
import { seededState } from '../fixtures';
import { createTestAuth, memoryStorage } from '../authTestUtils';
import { SESSION_KEY } from '../../src/features/auth/services/authService';

const heading = (name, level = 1) => screen.findByRole('heading', { level, name });

describe('route protection', () => {
  it('redirects signed-out visitors from protected routes to the login page', async () => {
    renderApp('/shipments', { signedIn: false });
    expect(await heading('Welcome back')).toBeInTheDocument();
    expect(screen.getByText(/Sign in to continue to \/shipments/)).toBeInTheDocument();
  });

  it('protects the root route', async () => {
    renderApp('/', { signedIn: false });
    expect(await heading('Welcome back')).toBeInTheDocument();
  });

  it('redirects signed-in users away from public pages', async () => {
    renderApp('/login');
    expect(await heading(/Command Center/)).toBeInTheDocument();
  });

  it('shows the public 404 for unknown routes when signed out', async () => {
    renderApp('/no/such/page', { signedIn: false });
    expect(await heading(/isn't on the map/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to sign in' })).toBeInTheDocument();
  });
});

describe('sign in', () => {
  it('signs in with one click as the demo user and returns to the requested page', async () => {
    const { user } = renderApp('/analytics', { signedIn: false });
    await heading('Welcome back');
    await user.click(screen.getByRole('button', { name: /Continue with Demo Account/ }));
    expect(await heading(/^Analytics$/)).toBeInTheDocument();
    const menu = screen.getByRole('button', { name: /Account menu for Alex Morgan/ });
    expect(within(menu).getByText('Operations Administrator')).toBeInTheDocument();
  });

  it('validates fields and reports invalid credentials', async () => {
    const { user } = renderApp('/login', { signedIn: false });
    await heading('Welcome back');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(screen.getByText('Enter your work email.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Work Email'), 'someone@company.com');
    await user.type(screen.getByLabelText('Password'), 'WrongPass1');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Incorrect email or password/);
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('toggles password visibility', async () => {
    const { user } = renderApp('/login', { signedIn: false });
    await heading('Welcome back');
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
  });
});

describe('sign up', () => {
  it('shows inline errors including password mismatch', async () => {
    const { user } = renderApp('/signup', { signedIn: false });
    await heading('Create your account');
    await user.type(screen.getByLabelText('Full Name'), 'Jordan Lee');
    await user.type(screen.getByLabelText('Work Email'), 'not-an-email');
    await user.type(screen.getByLabelText('Password'), 'Secure123');
    await user.type(screen.getByLabelText('Confirm Password'), 'Secure999');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByText(/Enter a valid email address/)).toBeInTheDocument();
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
  });

  it('registers a local demo account and lands on the dashboard', async () => {
    const { user } = renderApp('/signup', { signedIn: false });
    await heading('Create your account');
    await user.type(screen.getByLabelText('Full Name'), 'Jordan Lee');
    await user.type(screen.getByLabelText('Work Email'), 'jordan@acme.io');
    await user.type(screen.getByLabelText('Password'), 'Secure123');
    await user.type(screen.getByLabelText('Confirm Password'), 'Secure123');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await heading(/Command Center/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Account menu for Jordan Lee/ })).toBeInTheDocument();
  });
});

describe('sessions and logout', () => {
  it('restores a remembered session on a fresh app load (refresh / reopen)', async () => {
    const local = memoryStorage();
    const first = createTestAuth({ local });
    const user = userEvent.setup();
    const view = render(<App initialEntries={['/login']} initialState={seededState()} persist={false} authService={first.service} />);
    await heading('Welcome back');
    await user.click(screen.getByLabelText('Remember me'));
    await user.click(screen.getByRole('button', { name: /Continue with Demo Account/ }));
    await heading(/Command Center/);
    expect(JSON.parse(local.getItem(SESSION_KEY)).session.persistence).toBe('local');
    view.unmount();

    // New browser session: fresh sessionStorage, same localStorage.
    const reopened = createTestAuth({ local, session: memoryStorage() });
    render(<App initialEntries={['/shipments']} initialState={seededState()} persist={false} authService={reopened.service} />);
    expect(await heading(/^Shipments$/)).toBeInTheDocument();
  });

  it('does not survive a new browser session without remember me', async () => {
    const local = memoryStorage();
    const session = memoryStorage();
    const first = createTestAuth({ local, session });
    const user = userEvent.setup();
    const view = render(<App initialEntries={['/login']} initialState={seededState()} persist={false} authService={first.service} />);
    await heading('Welcome back');
    await user.click(screen.getByRole('button', { name: /Continue with Demo Account/ }));
    await heading(/Command Center/);
    expect(session.getItem(SESSION_KEY)).toBeTruthy();
    expect(local.getItem(SESSION_KEY)).toBeNull();
    view.unmount();

    // Same tab refresh keeps sessionStorage → still signed in.
    const refreshed = render(<App initialEntries={['/dashboard']} initialState={seededState()} persist={false} authService={createTestAuth({ local, session }).service} />);
    expect(await heading(/Command Center/)).toBeInTheDocument();
    refreshed.unmount();

    // Browser reopened → sessionStorage is gone → login required.
    render(<App initialEntries={['/dashboard']} initialState={seededState()} persist={false} authService={createTestAuth({ local, session: memoryStorage() }).service} />);
    expect(await heading('Welcome back')).toBeInTheDocument();
  });

  it('logs out from the profile menu, clears the session and blocks protected routes', async () => {
    const { user, auth } = renderApp('/dashboard');
    await heading(/Command Center/);
    await user.click(screen.getByRole('button', { name: /Account menu for Alex Morgan/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Logout' }));
    expect(await heading('Welcome back')).toBeInTheDocument();
    expect(screen.getByText('You have been signed out.')).toBeInTheDocument();
    expect(auth.local.getItem(SESSION_KEY)).toBeNull();
    expect(auth.service.restoreSession()).toBeNull();
  });

  it('shows the profile page with account and session details', async () => {
    const { user } = renderApp('/dashboard');
    await heading(/Command Center/);
    await user.click(screen.getByRole('button', { name: /Account menu for Alex Morgan/ }));
    await user.click(screen.getByRole('menuitem', { name: 'My Profile' }));
    expect(await heading('My Profile')).toBeInTheDocument();
    expect(screen.getByText('alex@opsgrid.demo')).toBeInTheDocument();
    expect(screen.getByText(/Demo Account · shared demo identity/)).toBeInTheDocument();
    expect(screen.getByText('Remembered on this device')).toBeInTheDocument();
  });
});

describe('forgot password', () => {
  it('explains that recovery is unavailable instead of pretending to send email', async () => {
    renderApp('/forgot-password', { signedIn: false });
    expect(await heading('Reset your password')).toBeInTheDocument();
    expect(screen.getByText(/isn.t available in demo mode/)).toBeInTheDocument();
    expect(screen.getByText(/no email has been sent/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to sign in/ })).toHaveAttribute('href', '/login');
  });
});
