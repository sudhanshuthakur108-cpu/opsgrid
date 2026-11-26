import { T } from './actionTypes';
import { mergePreferences } from './initialState';

/** UI-only transitions. Returns the same slice when nothing changes. */
export function uiReducer(ui, action, ctx) {
  switch (action.type) {
    case T.PREFERENCES_UPDATE: {
      const { patch } = action.payload;
      const merged = mergePreferences({
        ...ui.preferences,
        ...patch,
        profile: { ...ui.preferences.profile, ...(patch.profile ?? {}) },
        table: { ...ui.preferences.table, ...(patch.table ?? {}) },
        dashboard: {
          ...ui.preferences.dashboard,
          ...(patch.dashboard ?? {}),
          widgets: { ...ui.preferences.dashboard.widgets, ...(patch.dashboard?.widgets ?? {}) },
        },
        notifications: { ...ui.preferences.notifications, ...(patch.notifications ?? {}) },
        live: { ...ui.preferences.live, ...(patch.live ?? {}) },
      });
      return { ...ui, preferences: merged };
    }
    case T.SIDEBAR_TOGGLE:
      return { ...ui, preferences: { ...ui.preferences, sidebarCollapsed: !ui.preferences.sidebarCollapsed } };
    case T.COMMAND_PALETTE_SET:
      return ui.commandPaletteOpen === action.payload.open ? ui : { ...ui, commandPaletteOpen: action.payload.open };
    case T.SHORTCUTS_HELP_SET:
      return ui.shortcutsHelpOpen === action.payload.open ? ui : { ...ui, shortcutsHelpOpen: action.payload.open };
    case T.NOTIFICATION_PUSH: {
      const { level, title, message, link } = action.payload;
      if (ui.preferences.notifications[level] === false) return ui;
      const item = { id: ctx.nextId('NTF'), level, title, message, link, timestamp: ctx.now, read: false };
      return { ...ui, notifications: [item, ...ui.notifications].slice(0, 50) };
    }
    case T.NOTIFICATION_MARK_READ:
      return { ...ui, notifications: ui.notifications.map((n) => (n.id === action.payload.id ? { ...n, read: true } : n)) };
    case T.NOTIFICATIONS_MARK_ALL_READ:
      return { ...ui, notifications: ui.notifications.map((n) => (n.read ? n : { ...n, read: true })) };
    case T.NOTIFICATION_REMOVE:
      return { ...ui, notifications: ui.notifications.filter((n) => n.id !== action.payload.id) };
    case T.NOTIFICATIONS_CLEAR:
      return ui.notifications.length ? { ...ui, notifications: [] } : ui;
    default:
      return ui;
  }
}
