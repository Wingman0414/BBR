import { useState } from 'react';
import { deleteAccount, deleteCloudCopy, signOut, syncNow, useSyncStatus } from '../../sync/controller';
import { Sheet } from '../../components/Sheet';

const ago = (t?: number) => {
  if (!t) return 'not yet';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

/** ST-02 account and cloud sync */
export function CloudSync() {
  const status = useSyncStatus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmCloudDelete, setConfirmCloudDelete] = useState(false);
  const [confirmAccountDelete, setConfirmAccountDelete] = useState(false);
  const [typed, setTyped] = useState('');

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card stack" aria-labelledby="s-sync">
      <h2 id="s-sync" style={{ fontSize: '1.125rem' }}>Account and sync</h2>
      {status.signedIn ? (
        <>
          <p className="small">Signed in as <b>{status.email}</b>.</p>
          <p className="small muted" aria-live="polite">
            {status.phase === 'syncing'
              ? 'Syncing…'
              : status.phase === 'offline'
                ? 'Offline. Changes are saved here and sync when you are back online.'
                : status.phase === 'error'
                  ? status.error
                  : `Last synced ${ago(status.lastSyncAt)}.`}
          </p>
          <p className="xsmall muted">Your logs, plans, recipes and check-ins are backed up to your private cloud copy and kept the same on every device you sign in on. Photos and display settings stay on each device.</p>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn" disabled={status.phase === 'syncing'} onClick={() => void syncNow()}>Sync now</button>
            <button type="button" className="btn btn-ghost" onClick={() => void run(signOut)}>Sign out</button>
          </div>
          <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-start', color: 'var(--danger, inherit)' }} onClick={() => setConfirmCloudDelete(true)}>Delete cloud copy…</button>
          <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-start', color: 'var(--danger, inherit)' }} onClick={() => { setTyped(''); setConfirmAccountDelete(true); }}>Delete account…</button>
        </>
      ) : (
        <p className="small muted" aria-live="polite">Not connected yet. Sync starts when you are back online.</p>
      )}
      {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}

      <Sheet open={confirmCloudDelete} title="Delete your cloud copy?" onClose={() => setConfirmCloudDelete(false)}>
        <p>This deletes everything stored in the cloud and signs you out. Data on this device is kept, but other devices will stop syncing. You will need to sign in again to keep using BBR. It cannot be undone.</p>
        <button
          type="button"
          className="btn btn-danger btn-block"
          disabled={busy}
          onClick={() => void run(async () => { await deleteCloudCopy(); setConfirmCloudDelete(false); })}
        >
          Delete cloud copy
        </button>
      </Sheet>

      <Sheet open={confirmAccountDelete} title="Delete your BBR account?" onClose={() => setConfirmAccountDelete(false)}>
        <p>This permanently deletes your sign-in, your cloud copy and your BBR profile, and clears this device, including photos. Other devices are signed out the next time they connect. Export your data first if you want to keep it. It cannot be undone.</p>
        <label className="field">
          <span>Type DELETE to confirm</span>
          <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </label>
        <button
          type="button"
          className="btn btn-danger btn-block"
          disabled={busy || typed !== 'DELETE'}
          onClick={() => void run(async () => { await deleteAccount(); setConfirmAccountDelete(false); })}
        >
          Delete account
        </button>
        {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
      </Sheet>
    </section>
  );
}
