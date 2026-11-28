import { useEffect, useState, type SVGProps } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { unreadCount } from '../social/notifications';
import { useSyncStatus } from '../sync/controller';

export const BellIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...p}>
    <path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 20.5a2 2 0 004 0" />
  </svg>
);

/** Top bar bell with the number of unread notifications. Checks when the page changes, when the app comes back, and every minute. */
export function NotificationBell() {
  const { pathname } = useLocation();
  const { hasAccount } = useSyncStatus();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!hasAccount) return;
    let alive = true;
    const check = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      void unreadCount().then((n) => alive && setCount(n));
    };
    check();
    const t = window.setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      alive = false;
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', check);
    };
  }, [pathname, hasAccount]);

  const label = count ? `Notifications, ${count >= 100 ? '99+' : count} unread` : 'Notifications';
  return (
    <NavLink to="/notifications" className="icon-btn bell" aria-label={label}>
      <BellIcon />
      {count > 0 && <span className="bell-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </NavLink>
  );
}
