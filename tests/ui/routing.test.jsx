import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderApp } from './renderApp';
import { seedDataset } from '../fixtures';

let errorSpy;
beforeEach(() => {
  errorSpy = vi.spyOn(console, 'error');
});
afterEach(() => {
  errorSpy.mockRestore();
});

const ROUTES = [
  ['/dashboard', /Command Center/],
  ['/shipments', /^Shipments$/],
  ['/tracking', /Shipment tracking/],
  ['/exceptions', /Exception Center/],
  ['/analytics', /^Analytics$/],
  ['/carriers', /^Carriers$/],
  ['/activity', /^Activity$/],
  ['/settings', /^Settings$/],
];

describe('routing', () => {
  it.each(ROUTES)('renders %s without console errors', async (path, heading) => {
    renderApp(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading }, { timeout: 8000 })).toBeInTheDocument();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('redirects / to the dashboard', async () => {
    renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: /Command Center/ })).toBeInTheDocument();
  });

  it('renders a shipment detail page with its timeline', async () => {
    const s = seedDataset().shipments.at(-1);
    renderApp(`/shipments/${s.id}`);
    expect(await screen.findByRole('heading', { level: 1, name: s.trackingNumber })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: /Tracking events/ })).toBeInTheDocument();
    // Breadcrumb shows the tracking number
    expect(within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText(s.trackingNumber)).toBeInTheDocument();
  });

  it('shows a not-found state for unknown shipments and a 404 for unknown routes', async () => {
    renderApp('/shipments/SHP-999999');
    expect(await screen.findByRole('heading', { level: 1, name: /Shipment not found/ })).toBeInTheDocument();
  });

  it('renders the 404 page', async () => {
    renderApp('/definitely/not/here');
    expect(await screen.findByRole('heading', { name: /isn.t on the map/ })).toBeInTheDocument();
    expect(screen.getByText('/definitely/not/here')).toBeInTheDocument();
  });

  it('navigates via the sidebar', async () => {
    const { user } = renderApp('/dashboard');
    await screen.findByRole('heading', { level: 1, name: /Command Center/ });
    await user.click(within(screen.getByRole('complementary', { name: 'Primary' })).getByRole('link', { name: /Carriers/ }));
    expect(await screen.findByRole('heading', { level: 1, name: /^Carriers$/ })).toBeInTheDocument();
  });
});
