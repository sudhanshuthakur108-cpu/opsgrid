import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from './renderApp';
import { seedDataset } from '../fixtures';

const pageHeading = (name) => screen.findByRole('heading', { level: 1, name }, { timeout: 8000 });

describe('shipment management', () => {
  it('validates and creates a shipment from the form', async () => {
    const { user } = renderApp('/shipments?new=1');
    const dialog = await screen.findByRole('dialog', { name: 'Create shipment' }, { timeout: 8000 });

    // Submitting empty shows validation errors and does not close the dialog
    await user.click(within(dialog).getByRole('button', { name: 'Create shipment' }));
    expect(within(dialog).getByText('Customer is required.')).toBeInTheDocument();
    expect(within(dialog).getByText('Select a carrier.')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/^Customer\*?$/), 'Zephyr Robotics');
    await user.type(within(dialog).getByLabelText(/^Tracking number/), 'OG5550001111');
    const [originCity, destinationCity] = within(dialog).getAllByLabelText(/^City/);
    await user.type(originCity, 'Chicago');
    await user.type(destinationCity, 'Seattle');
    await user.selectOptions(within(dialog).getByLabelText(/^Carrier/), 'CAR-02');
    await user.type(within(dialog).getByLabelText(/^Weight/), '42');
    await user.click(within(dialog).getByRole('button', { name: 'Create shipment' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Create shipment' })).not.toBeInTheDocument());
    expect(await screen.findByText('Shipment created')).toBeInTheDocument();
    // Newest first by default sort → appears on page one
    expect(screen.getByRole('link', { name: 'OG5550001111' })).toBeInTheDocument();
  });

  it('filters the table by search (debounced) and shows an empty state', async () => {
    const { user } = renderApp('/shipments');
    await pageHeading(/^Shipments$/);
    const target = seedDataset().shipments[10];
    await user.type(screen.getByRole('searchbox', { name: /Search shipments/ }), target.trackingNumber);
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2)); // header + 1
    expect(screen.getByRole('link', { name: target.trackingNumber })).toBeInTheDocument();

    await user.clear(screen.getByRole('searchbox', { name: /Search shipments/ }));
    await user.type(screen.getByRole('searchbox', { name: /Search shipments/ }), 'zzzz-no-match');
    expect(await screen.findByText('No shipments match these filters')).toBeInTheDocument();
  });

  it('deletes selected shipments after confirmation and can undo', async () => {
    const { user } = renderApp('/shipments');
    await pageHeading(/^Shipments$/);
    const first = screen.getAllByRole('checkbox', { name: /^Select OG/ })[0];
    const label = first.getAttribute('aria-label').replace('Select ', '');
    await user.click(first);
    const bulk = screen.getByRole('region', { name: 'Bulk actions' });
    await user.click(within(bulk).getByRole('button', { name: 'Delete' }));
    const confirm = await screen.findByRole('dialog');
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: label })).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /^Undo: Delete shipment/ }));
    expect(await screen.findByRole('link', { name: label })).toBeInTheDocument();
  });

  it('changes status from the detail page and updates the timeline', async () => {
    const s = seedDataset().shipments.find((sh) => sh.status === 'In Transit');
    const { user } = renderApp(`/shipments/${s.id}`);
    await pageHeading(s.trackingNumber);
    await user.click(screen.getByRole('button', { name: 'Update status' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/New status/), 'Delayed');
    // Exceptional override requires confirmation
    const submit = within(dialog).getByRole('button', { name: 'Update status' });
    expect(submit).toBeDisabled();
    await user.click(within(dialog).getByLabelText(/I confirm this exceptional status change/));
    await user.click(submit);

    const timeline = await screen.findByRole('list', { name: /Tracking events/ });
    expect(within(timeline).getAllByText('Delayed').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/open exception/i).length).toBeGreaterThan(0);
  });
});

describe('exception workflow', () => {
  it('resolves an exception with notes from the drawer', async () => {
    const x = seedDataset().exceptions.find((e) => e.status !== 'Resolved');
    const { user } = renderApp(`/exceptions?selected=${x.id}`);
    const drawer = await screen.findByRole('dialog', { name: new RegExp(x.id) }, { timeout: 8000 });
    await user.click(within(drawer).getByRole('button', { name: /Resolve…/ }));
    await user.click(within(drawer).getByRole('button', { name: 'Resolve exception' }));
    expect(within(drawer).getByText(/at least 10 characters/)).toBeInTheDocument();
    await user.type(within(drawer).getByLabelText(/Resolution notes/), 'Carrier confirmed redelivery window with consignee.');
    await user.click(within(drawer).getByRole('button', { name: 'Resolve exception' }));
    expect(await within(drawer).findByText(/^Resolved /)).toBeInTheDocument();
    expect(within(drawer).getAllByText('Carrier confirmed redelivery window with consignee.').length).toBeGreaterThan(0);
  });
});

describe('command palette and shortcuts', () => {
  it('opens with Ctrl+K, finds a shipment and navigates to it', async () => {
    const s = seedDataset().shipments[3];
    const { user } = renderApp('/dashboard');
    await pageHeading(/Command Center/);
    await user.keyboard('{Control>}k{/Control}');
    const input = await screen.findByRole('combobox', { name: /Command palette/ });
    await user.type(input, s.trackingNumber);
    expect(await screen.findByRole('option', { name: new RegExp(s.trackingNumber) })).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Enter}');
    expect(await pageHeading(s.trackingNumber)).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Command palette/ })).not.toBeInTheDocument();
  });

  it('closes the palette with Escape and supports g-then-key navigation', async () => {
    const { user } = renderApp('/dashboard');
    await pageHeading(/Command Center/);
    await user.click(screen.getByRole('button', { name: 'Search and commands' }));
    await screen.findByRole('combobox', { name: /Command palette/ });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('combobox', { name: /Command palette/ })).not.toBeInTheDocument());
    await user.keyboard('ge');
    expect(await pageHeading(/Exception Center/)).toBeInTheDocument();
  });
});

describe('tracking and notifications', () => {
  it('looks up a tracking number', async () => {
    const s = seedDataset().shipments[42];
    const { user } = renderApp('/tracking');
    await pageHeading(/Shipment tracking/);
    await user.type(screen.getByRole('textbox', { name: 'Tracking number' }), s.trackingNumber);
    await user.click(screen.getByRole('button', { name: 'Track' }));
    expect(await screen.findByRole('heading', { name: s.trackingNumber })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: /Tracking events/ })).toBeInTheDocument();
  });

});
