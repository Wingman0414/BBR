import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSyncStatus } from '../../sync/controller';
import { clearNotifications, loadNotifications, markAllRead, NOTIFICATION_TEXT, notificationLink, type AppNotification } from '../../social/notifications';
import { timeAgo } from '../../domain/reminders';

/** NT-01 Notifications: likes, comments and follows, newest first. Opening the list marks them read. */
export function Notifications() {
  const { signedIn } = useSyncStatus();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const list = await loadNotifications();
      setItems(list);
      if (list.some((n) => !n.read)) await markAllRead();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load notifications.');
    }
  }, []);

  useEffect(() => {
    if (signedIn) void load();
  }, [signedIn, load]);

  if (!signedIn) {
    return (
      <section className="card stack" style={{ maxWidth: 640 }}>
        <p className="small muted">Notifications need a connection.</p>
      </section>
    );
  }

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 640 }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        <Link to="/settings/notifications" className="btn btn-ghost">Alert settings</Link>
        <span className="spacer" />
        <button type="button" className="btn btn-ghost" onClick={() => void load()}>Refresh</button>
        {items && items.length > 0 && (
          <button type="button" className="btn btn-ghost" onClick={async () => { try { await clearNotifications(); setItems([]); } catch (e) { setError(e instanceof Error ? e.message : 'Could not clear.'); } }}>Clear all</button>
        )}
      </div>
      {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
      {items === null && !error && <p className="small muted">Loading…</p>}
      {items && items.length === 0 && (
        <section className="card stack">
          <p className="small">No notifications yet.</p>
          <p className="small muted">Likes, comments and follow requests show up here.</p>
        </section>
      )}
      {items && items.length > 0 && (
        <ul className="card stack" style={{ listStyle: 'none', padding: 'var(--space-3)', gap: 0 }} aria-label="Notifications">
          {items.map((n) => (
            <li key={n.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--surface-raised)' }}>
              <Link to={notificationLink(n)} className="row" style={{ gap: 10, textDecoration: 'none', color: 'inherit' }}>
                {!n.read && <span aria-label="New" style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--accent)', flex: 'none' }} />}
                <span className="small" style={{ flex: 1 }}>
                  <strong>{n.actor ? n.actor.displayName : 'Someone'}</strong>{n.actor && <span className="muted"> @{n.actor.username}</span>} {NOTIFICATION_TEXT[n.kind]}
                </span>
                <span className="small muted" style={{ flex: 'none' }}>{timeAgo(n.createdAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
