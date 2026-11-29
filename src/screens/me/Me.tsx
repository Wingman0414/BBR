import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useSyncStatus } from '../../sync/controller';
import { getMyProfile } from '../../social/profiles';

/** The Me button: your own profile page when you have one, otherwise a way to make one. Settings is one tap away. */
export function Me() {
  const { signedIn } = useSyncStatus();
  const [state, setState] = useState<{ username: string | null } | { error: string } | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    getMyProfile()
      .then((p) => live && setState({ username: p?.username ?? null }))
      .catch((e: unknown) => live && setState({ error: e instanceof Error ? e.message : 'Could not load your profile.' }));
    return () => {
      live = false;
    };
  }, [signedIn]);

  if (state && 'username' in state && state.username) return <Navigate to={`/people/${state.username}`} replace />;

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 640 }}>
      <section className="card stack" aria-labelledby="me-title">
        <h2 id="me-title" style={{ fontSize: '1.125rem' }}>Your profile</h2>
        {!signedIn ? (
          <p className="small muted">Connect to the internet to see your profile.</p>
        ) : state === null ? (
          <p className="small muted">Loading…</p>
        ) : 'error' in state ? (
          <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{state.error}</p>
        ) : (
          <>
            <p className="small muted">You don&apos;t have a BBR profile yet. Make one to share workouts and follow friends.</p>
            <Link to="/settings/profile" className="btn" style={{ alignSelf: 'flex-start' }}>Set up profile</Link>
          </>
        )}
      </section>
      <Link to="/settings" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>Settings</Link>
    </div>
  );
}
