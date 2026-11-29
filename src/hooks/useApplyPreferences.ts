import { useEffect } from 'react';
import { useSettings } from '../data/hooks';

/** Applies theme, color scheme and motion preferences to <html>. */
export function useApplyPreferences() {
  const { theme, motion, accent = 'teal' } = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    if (accent === 'teal') delete root.dataset.accent;
    else root.dataset.accent = accent;
  }, [accent]);
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const resolved = theme === 'system' ? (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : theme;
      root.dataset.theme = resolved;
      const meta = document.querySelector('meta[name="theme-color"]');
      meta?.setAttribute('content', resolved === 'light' ? '#F4F7FA' : resolved === 'high-contrast' ? '#000000' : '#080B0E');
    };
    apply();
    if (motion === 'reduce') root.dataset.motion = 'reduce';
    else delete root.dataset.motion;
    const mq = window.matchMedia?.('(prefers-color-scheme: light)');
    if (theme === 'system' && mq) {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [theme, motion]);
}
