import { useSyncExternalStore } from 'react';

function subscribe(cb: () => void) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

export function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <div role="status" className="offline-banner" style={{ margin: '0 16px 8px', padding: '8px 12px', borderRadius: 12, background: 'var(--surface-raised)', fontSize: '0.875rem' }}>
      You're offline. Everything you log is saved on this device.
    </div>
  );
}
