/* BBR push alerts. Loaded into the app's service worker (see vite.config.ts, workbox.importScripts). */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'BBR', body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'BBR';
  // Every push shows a notification: Safari stops delivering to apps that receive pushes silently.
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      vibrate: data.kind === 'rest' ? [300, 120, 300, 120, 300] : undefined,
      requireInteraction: data.kind === 'rest',
      data: { url: data.url || '' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || 'home';
  const target = new URL(path.replace(/^\/+/, ''), self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if ('focus' in w) {
          if ('navigate' in w) w.navigate(target).catch(() => undefined);
          return w.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
