import { usePreferences } from '../context/hooks';
import { useMediaQuery } from './useMediaQuery';

/** 'dark' | 'light' after resolving the "system" preference. */
export function useResolvedTheme() {
  const { theme } = usePreferences();
  const prefersLight = useMediaQuery('(prefers-color-scheme: light)');
  if (theme === 'system') return prefersLight ? 'light' : 'dark';
  return theme === 'light' ? 'light' : 'dark';
}
