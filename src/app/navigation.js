import {
  Activity,
  AlertTriangle,
  BarChart3,
  LayoutDashboard,
  Package,
  Radar,
  Settings,
  Truck,
} from 'lucide-react';

/** Single source of truth for primary navigation, breadcrumbs, palette and "g" shortcuts. */
export const NAV_ITEMS = [
  { path: '/dashboard', label: 'Overview', icon: LayoutDashboard, shortcut: 'd', section: 'Operate', description: 'Command center KPIs and live network health' },
  { path: '/shipments', label: 'Shipments', icon: Package, shortcut: 's', section: 'Operate', description: 'Search, create and manage shipments' },
  { path: '/tracking', label: 'Tracking', icon: Radar, shortcut: 't', section: 'Operate', description: 'Shipment timeline by tracking number' },
  { path: '/exceptions', label: 'Exceptions', icon: AlertTriangle, shortcut: 'e', section: 'Operate', description: 'Triage and resolve operational exceptions' },
  { path: '/analytics', label: 'Analytics', icon: BarChart3, shortcut: 'a', section: 'Analyze', description: 'Performance trends and period comparisons' },
  { path: '/carriers', label: 'Carriers', icon: Truck, shortcut: 'c', section: 'Analyze', description: 'Carrier directory, performance and allocation' },
  { path: '/activity', label: 'Activity', icon: Activity, shortcut: 'l', section: 'Analyze', description: 'Audit log of every operational action' },
  { path: '/settings', label: 'Settings', icon: Settings, shortcut: ',', section: 'System', description: 'Preferences and demo data controls' },
];

export const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], mac: ['⌘', 'K'], description: 'Open command palette / global search' },
  { keys: ['?'], description: 'Show keyboard shortcuts' },
  { keys: ['N'], description: 'New shipment' },
  { keys: ['/'], description: 'Focus page search' },
  { keys: ['Ctrl', 'Z'], mac: ['⌘', 'Z'], description: 'Undo last shipment / exception change' },
  { keys: ['Ctrl', 'Shift', 'Z'], mac: ['⌘', '⇧', 'Z'], description: 'Redo' },
  { keys: ['Ctrl', 'B'], mac: ['⌘', 'B'], description: 'Collapse / expand sidebar' },
  { keys: ['Esc'], description: 'Close dialog, drawer or menu' },
  ...NAV_ITEMS.map((n) => ({ keys: ['G', n.shortcut === ',' ? ',' : n.shortcut.toUpperCase()], description: `Go to ${n.label}` })),
];
