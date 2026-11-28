import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSyncStatus } from '../../sync/controller';
import { getProfile, searchProfiles, type PublicProfile } from '../../social/profiles';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

function Badge({ name }: { name: string }) {
  return (
    <span aria-hidden="true" style={{ display: 'inline-grid', placeItems: 'center', width: 40, height: 40, borderRadius: '50%', background: 'var(--surface-2, #1a2027)', fontWeight: 600, flex: 'none' }}>
      {initials(name)}
    </span>
  );
}

/** SO-01 Find people: search BBR members by username or display name. */
export function People() {
  const { signedIn } = useSyncStatus();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<PublicProfile[] | null>(null);
  const [error, setError] = useState('');
  const term = q.trim().replace(/^@/, '');
  const searching = signedIn && term.length >= 2;

  useEffect(() => {
    if (!searching) return;
    let live = true;
    const t = window.setTimeout(() => {
      searchProfiles(term)
        .then((r) => {
          if (live) {
            setResults(r);
            setError('');
          }
        })
        .catch((e: unknown) => live && setError(e instanceof Error ? e.message : 'Search failed.'));
    }, 300);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [term, searching]);

  const shown = searching ? results : null;

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 640 }}>
      <section className="card stack">
        <label className="field">
          <span>Search BBR members</span>
          <input className="input" type="search" placeholder="Username or name" value={q} onChange={(e) => setQ(e.target.value)} autoCapitalize="none" spellCheck={false} disabled={!signedIn} />
        </label>
        {!signedIn && <p className="small muted">Connect to the internet to search for people.</p>}
        {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
        {shown && shown.length === 0 && <p className="small muted" role="status">No one found. Check the spelling, or they may have hidden their profile from search.</p>}
        {shown && shown.length > 0 && (
          <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 8 }} aria-label="Search results">
            {shown.map((p) => (
              <li key={p.userId}>
                <Link to={`/people/${p.username}`} className="row" style={{ gap: 12, alignItems: 'center', textDecoration: 'none', color: 'inherit' }}>
                  <Badge name={p.displayName} />
                  <span className="stack" style={{ gap: 0 }}>
                    <b>{p.displayName}</b>
                    <span className="xsmall muted">@{p.username}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="xsmall muted">Following and shared workouts are coming in the next update.</p>
    </div>
  );
}

/** SO-02 Profile card of another member. */
export function PersonCard() {
  const { username = '' } = useParams();
  const { signedIn } = useSyncStatus();
  const [loaded, setLoaded] = useState<{ username: string; profile: PublicProfile | null } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    getProfile(username)
      .then((profile) => live && setLoaded({ username, profile }))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load this profile.'));
    return () => {
      live = false;
    };
  }, [username, signedIn]);

  const p = loaded?.username === username ? loaded.profile : undefined;

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 640 }}>
      <Link to="/people" className="small">← Find people</Link>
      <section className="card stack">
        {!signedIn ? (
          <p className="small muted">Connect to the internet to see profiles.</p>
        ) : error ? (
          <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>
        ) : p === undefined ? (
          <p className="small muted">Loading…</p>
        ) : p === null ? (
          <p className="small muted">No BBR member has that username.</p>
        ) : (
          <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
            <Badge name={p.displayName} />
            <div className="stack" style={{ gap: 4 }}>
              <h2 style={{ fontSize: '1.25rem' }}>{p.displayName}</h2>
              <span className="small muted">@{p.username}</span>
              {p.bio && <p className="small">{p.bio}</p>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
