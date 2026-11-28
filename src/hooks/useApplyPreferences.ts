import { useEffect } from 'react';
import { useSettings } from '../data/hooks';

/** Applies theme and motion preferences to <html>. */
export function useApplyPreferences() {
  const { theme, motion } = useSettings();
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
