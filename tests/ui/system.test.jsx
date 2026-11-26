import { describe, expect, it } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from './renderApp';
import { App } from '../../src/app/App';
import { seededState } from '../fixtures';
import { STORAGE_KEY } from '../../src/services/storage';
import { createTestAuth } from '../authTestUtils';

const heading = (name) => screen.findByRole('heading', { level: 1, name });

const withNotifications = () => {
  const state = seededState();
  const n = (id, level, title) => ({ id, level, title, message: '', link: null, timestamp: new Date().toISOString(), read: false });
  return { ...state, ui: { ...state.ui, notifications: [n('N1', 'critical', 'Critical exception: Delivery Delayed'), n('N2', 'success', 'Import complete')] } };
};

describe('notification center', () => {
  it('shows unread count, marks all as read and clears', async () => {
    const { user } = renderApp('/dashboard', { state: withNotifications() });
    await heading(/Command Center/);
    const bell = screen.getByRole('button', { name: 'Notifications (2 unread)' });
    await user.click(bell);
    const panel = await screen.findByRole('dialog', { name: 'Notifications' });
    expect(within(panel).getByText('Critical exception: Delivery Delayed')).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'Mark all as read' }));
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'Clear all notifications' }));
    expect(within(panel).getByText(/all caught up/)).toBeInTheDocument();
  });
});

describe('simulated live mode', () => {
  it('starts, produces simulated updates on an interval, and stops cleanly', async () => {
    const state = seededState();
    const fast = { ...state, ui: { ...state.ui, preferences: { ...state.ui.preferences, live: { intervalMs: 1500 } } } };
    const { user } = renderApp('/activity', { state: fast });
    await heading(/^Activity$/);
    await user.click(screen.getByRole('button', { name: /Live mode/ }));
    expect(screen.getByRole('button', { name: 'Stop simulated live mode' })).toBeInTheDocument();
    expect(await screen.findByText('Started simulated live mode')).toBeInTheDocument();
    // At least one simulated status change lands in the activity log
    expect((await screen.findAllByText('Live Simulator', {}, { timeout: 5000 })).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Stop simulated live mode' }));
    expect(await screen.findByText('Stopped simulated live mode')).toBeInTheDocument();
    const count = screen.getAllByText('Live Simulator').length;
    await act(() => new Promise((r) => setTimeout(r, 1800)));
    expect(screen.getAllByText('Live Simulator').length).toBe(count); // interval cleared
  }, 20000);
});

describe('settings and persistence', () => {
  it('switches theme and reflects it on the document', async () => {
    const { user } = renderApp('/settings');
    await heading(/^Settings$/);
    await user.click(within(screen.getByRole('group', { name: 'Theme' })).getByRole('button', { name: 'Light' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'));
    await user.click(within(screen.getByRole('group', { name: 'Theme' })).getByRole('button', { name: 'Dark' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
  });

  it('persists changes to storage (debounced) and restores them on reload', async () => {
    const store = new Map();
    const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
    const user = userEvent.setup();
    const { service } = createTestAuth({ signedIn: true });
    const first = render(<App initialEntries={['/settings']} initialState={seededState()} storage={storage} authService={service} />);
    await heading(/^Settings$/);
    await user.click(within(screen.getByRole('group', { name: 'Density' })).getByRole('button', { name: 'Compact' }));
    await waitFor(() => expect(JSON.parse(store.get(STORAGE_KEY)).ui.preferences.density).toBe('compact'));
    first.unmount();

    // A fresh app instance with no injected state loads from storage
    render(<App initialEntries={['/settings']} storage={storage} authService={service} />);
    await heading(/^Settings$/);
    expect(within(screen.getByRole('group', { name: 'Density' })).getByRole('button', { name: 'Compact' })).toHaveAttribute('aria-pressed', 'true');
  });
});
