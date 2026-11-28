import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSyncStatus } from '../../sync/controller';
import { getMyProfile, normalizeUsername, profileErrors, saveMyProfile, USERNAME_RULE } from '../../social/profiles';

/** ST-03 BBR profile card: the only thing other members can see about you (no health data). */
export function SocialProfile() {
  const { signedIn } = useSyncStatus();
  const [loaded, setLoaded] = useState(false);
  const [exists, setExists] = useState(false);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [discoverable, setDiscoverable] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    getMyProfile()
      .then((p) => {
        if (!live) return;
        if (p) {
          setExists(true);
          setUsername(p.username);
          setDisplayName(p.displayName);
          setBio(p.bio);
          setDiscoverable(p.discoverable);
        }
        setLoaded(true);
      })
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load your profile.'));
    return () => {
      live = false;
    };
  }, [signedIn]);

  const problems = profileErrors({ username: normalizeUsername(username), displayName, bio });

  return (
    <section className="card stack" aria-labelledby="s-social">
      <h2 id="s-social" style={{ fontSize: '1.125rem' }}>BBR profile</h2>
      <p className="xsmall muted">Other BBR members can see your username, display name and bio. Nothing else about you is shown.</p>
      {!signedIn ? (
        <p className="small muted">Connect to the internet to set up your profile.</p>
      ) : !loaded && !error ? (
        <p className="small muted">Loading…</p>
      ) : (
        <form
          className="stack"
          style={{ gap: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            setSaved(false);
            saveMyProfile({ username, displayName, bio, discoverable })
              .then(() => {
                setExists(true);
                setUsername(normalizeUsername(username));
                setSaved(true);
              })
              .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save.'))
              .finally(() => setBusy(false));
          }}
        >
          <label className="field">
            <span>Username</span>
            <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={21} aria-describedby="s-social-rule" />
          </label>
          <p id="s-social-rule" className="xsmall muted">{USERNAME_RULE}</p>
          <label className="field">
            <span>Display name</span>
            <input className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={40} />
          </label>
          <label className="field">
            <span>Bio (optional)</span>
            <textarea className="input" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} rows={2} />
          </label>
          <label className="choice">
            <input type="checkbox" checked={discoverable} onChange={(e) => setDiscoverable(e.target.checked)} />
            <span>Show me in search</span>
          </label>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button type="submit" className="btn" disabled={busy || problems.length > 0}>{busy ? 'Saving…' : exists ? 'Save profile' : 'Create profile'}</button>
            {exists && <Link to="/people" className="btn btn-ghost">Find people</Link>}
          </div>
          {saved && <p className="small" role="status">Profile saved.</p>}
        </form>
      )}
      {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
    </section>
  );
}
