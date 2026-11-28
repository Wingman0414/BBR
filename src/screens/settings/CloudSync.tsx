import { useState } from 'react';
import { deleteCloudCopy, sendCode, signOut, syncNow, useSyncStatus, verifyCode } from '../../sync/controller';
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
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmCloudDelete, setConfirmCloudDelete] = useState(false);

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
        </>
      ) : (
        <>
          <p className="small muted">Sign in to back up your data and use BBR on more than one device. Without signing in, everything stays on this device only.</p>
          {step === 'email' ? (
            <form className="stack" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void run(async () => { await sendCode(email); setStep('code'); }); }}>
              <label className="field">
                <span>Email</span>
                <input className="input" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <button type="submit" className="btn" disabled={busy || !/.+@.+\..+/.test(email)}>{busy ? 'Sending…' : 'Email me a sign-in code'}</button>
            </form>
          ) : (
            <form className="stack" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void run(() => verifyCode(email, code)); }}>
              <p className="small">We sent a 6-digit code to <b>{email}</b>. It can take a minute; check spam too.</p>
              <label className="field">
                <span>Code</span>
                <input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} style={{ maxWidth: 180, letterSpacing: '0.2em' }} />
              </label>
              <div className="row" style={{ flexWrap: 'wrap' }}>
                <button type="submit" className="btn" disabled={busy || code.length < 6}>{busy ? 'Signing in…' : 'Sign in'}</button>
                <button type="button" className="btn btn-ghost" onClick={() => { setStep('email'); setCode(''); setError(''); }}>Use a different email</button>
              </div>
            </form>
          )}
        </>
      )}
      {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}

      <Sheet open={confirmCloudDelete} title="Delete your cloud copy?" onClose={() => setConfirmCloudDelete(false)}>
        <p>This deletes everything stored in the cloud and signs you out. Data on this device is kept, but other devices will stop syncing. It cannot be undone.</p>
        <button
          type="button"
          className="btn btn-danger btn-block"
          disabled={busy}
          onClick={() => void run(async () => { await deleteCloudCopy(); setConfirmCloudDelete(false); })}
        >
          Delete cloud copy
        </button>
      </Sheet>
    </section>
  );
}
