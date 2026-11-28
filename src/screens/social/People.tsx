import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { currentUserId, useSyncStatus } from '../../sync/controller';
import { useProfile } from '../../data/hooks';
import { Showcase } from './Showcase';
import { getProfile, searchProfiles, type FullProfile, type PublicProfile } from '../../social/profiles';
import { acceptFollower, followInfo, listFollows, loadFeed, removeFollower, requestFollow, unfollow, type FollowInfo, type FollowPerson, type Post } from '../../social/feed';
import { Badge } from './Badge';
import { PostCard } from './PostCard';

function PersonRow({ p, children }: { p: PublicProfile; children?: ReactNode }) {
  return (
    <li className="row" style={{ gap: 12, alignItems: 'center' }}>
      <Link to={`/people/${p.username}`} className="row spacer" style={{ gap: 12, alignItems: 'center', textDecoration: 'none', color: 'inherit', minWidth: 0 }}>
        <Badge name={p.displayName} />
        <span className="stack" style={{ gap: 0, minWidth: 0 }}>
          <b>{p.displayName}</b>
          <span className="xsmall muted">@{p.username}</span>
        </span>
      </Link>
      {children}
    </li>
  );
}

const listStyle = { listStyle: 'none', margin: 0, padding: 0, gap: 10 } as const;

/** SO-01 Find people: search members, answer follow requests, manage followers and following. */
export function People() {
  const { signedIn } = useSyncStatus();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<PublicProfile[] | null>(null);
  const [followers, setFollowers] = useState<FollowPerson[] | null>(null);
  const [following, setFollowing] = useState<FollowPerson[] | null>(null);
  const [error, setError] = useState('');
  const term = q.trim().replace(/^@/, '');
  const searching = signedIn && term.length >= 2;

  const refresh = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([listFollows('followers'), listFollows('following')]);
      setFollowers(a);
      setFollowing(b);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your followers.');
    }
  }, []);

  useEffect(() => {
    if (signedIn) void refresh();
  }, [signedIn, refresh]);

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

  const act = (fn: () => Promise<void>) => () =>
    void fn()
      .then(refresh)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Something went wrong.'));

  const shown = searching ? results : null;
  const requests = (followers ?? []).filter((f) => f.status === 'pending');
  const accepted = (followers ?? []).filter((f) => f.status === 'accepted');

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 640 }}>
      <section className="card stack">
        <label className="field">
          <span>Search BBR members</span>
          <input className="input" type="search" placeholder="Username or name" value={q} onChange={(e) => setQ(e.target.value)} autoCapitalize="none" spellCheck={false} disabled={!signedIn} />
        </label>
        {!signedIn && <p className="small muted">Connect to the internet to search for people.</p>}
        {shown && shown.length === 0 && <p className="small muted" role="status">No one found. Check the spelling, or they may have hidden their profile from search.</p>}
        {shown && shown.length > 0 && (
          <ul className="stack" style={listStyle} aria-label="Search results">
            {shown.map((p) => <PersonRow key={p.userId} p={p} />)}
          </ul>
        )}
      </section>

      {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}

      {requests.length > 0 && (
        <section className="card stack" aria-labelledby="pp-req">
          <h2 id="pp-req" style={{ fontSize: '1.125rem' }}>Follow requests</h2>
          <p className="xsmall muted">Accepted followers see the workouts you share. Declining doesn't notify them.</p>
          <ul className="stack" style={listStyle}>
            {requests.map((p) => (
              <PersonRow key={p.userId} p={p}>
                <button type="button" className="btn" onClick={act(() => acceptFollower(p.userId))}>Accept</button>
                <button type="button" className="btn btn-ghost" onClick={act(() => removeFollower(p.userId))}>Decline</button>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}

      {signedIn && (
        <section className="card stack" aria-labelledby="pp-followers">
          <h2 id="pp-followers" style={{ fontSize: '1.125rem' }}>Followers{followers ? ` · ${accepted.length}` : ''}</h2>
          {accepted.length === 0 ? (
            <p className="small muted">{followers ? 'No followers yet.' : 'Loading…'}</p>
          ) : (
            <ul className="stack" style={listStyle}>
              {accepted.map((p) => (
                <PersonRow key={p.userId} p={p}>
                  <button type="button" className="btn btn-ghost" onClick={act(() => removeFollower(p.userId))} aria-label={`Remove ${p.displayName} as a follower`}>Remove</button>
                </PersonRow>
              ))}
            </ul>
          )}
        </section>
      )}

      {signedIn && (
        <section className="card stack" aria-labelledby="pp-following">
          <h2 id="pp-following" style={{ fontSize: '1.125rem' }}>Following{following ? ` · ${following.filter((f) => f.status === 'accepted').length}` : ''}</h2>
          {(following ?? []).length === 0 ? (
            <p className="small muted">{following ? 'Search above to find people to follow.' : 'Loading…'}</p>
          ) : (
            <ul className="stack" style={listStyle}>
              {following!.map((p) => (
                <PersonRow key={p.userId} p={p}>
                  {p.status === 'pending' && <span className="xsmall muted">Requested</span>}
                  <button type="button" className="btn btn-ghost" onClick={act(() => unfollow(p.userId))} aria-label={`${p.status === 'pending' ? 'Cancel request to' : 'Unfollow'} ${p.displayName}`}>
                    {p.status === 'pending' ? 'Cancel' : 'Unfollow'}
                  </button>
                </PersonRow>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

/** SO-02 Another member's profile: follow button, counts, and their shared workouts once you follow them. */
export function PersonCard() {
  const { username = '' } = useParams();
  const { signedIn } = useSyncStatus();
  const units = useProfile()?.units ?? 'metric';
  const [loaded, setLoaded] = useState<{ username: string; profile: FullProfile | null } | null>(null);
  const [info, setInfo] = useState<FollowInfo | null>(null);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadInfo = useCallback(async (p: PublicProfile) => {
    const i = await followInfo(p.userId);
    setInfo(i);
    const self = p.userId === currentUserId();
    setPosts(self || i.outgoing === 'following' ? await loadFeed(undefined, p.userId) : null);
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    getProfile(username)
      .then(async (profile) => {
        if (!live) return;
        setLoaded({ username, profile });
        if (profile) await loadInfo(profile);
      })
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load this profile.'));
    return () => {
      live = false;
    };
  }, [username, signedIn, loadInfo]);

  const p = loaded?.username === username ? loaded.profile : undefined;
  const self = !!p && p.userId === currentUserId();

  const act = (fn: () => Promise<void>) => {
    if (!p) return;
    setBusy(true);
    setError('');
    fn()
      .then(() => loadInfo(p))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Something went wrong.'))
      .finally(() => setBusy(false));
  };

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 640 }}>
      <Link to="/people" className="small">← People</Link>
      <section className="card stack">
        {!signedIn ? (
          <p className="small muted">Connect to the internet to see profiles.</p>
        ) : p === undefined ? (
          !error && <p className="small muted">Loading…</p>
        ) : p === null ? (
          <p className="small muted">No BBR member has that username.</p>
        ) : (
          <>
            <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
              <Badge name={p.displayName} />
              <div className="stack spacer" style={{ gap: 4 }}>
                <h2 style={{ fontSize: '1.25rem' }}>{p.displayName}</h2>
                <span className="small muted">@{p.username}</span>
                {p.bio && <p className="small">{p.bio}</p>}
                {info && <p className="xsmall muted tabular">{info.followers} followers · {info.following} following</p>}
              </div>
            </div>
            <Showcase data={p} units={units} />
            {self && <Link to="/settings" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>Edit profile</Link>}
            {info && !self && (
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                {info.outgoing === 'none' && <button type="button" className="btn" disabled={busy} onClick={() => act(() => requestFollow(p.userId))}>Follow</button>}
                {info.outgoing === 'requested' && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(() => unfollow(p.userId))}>Requested · Cancel</button>}
                {info.outgoing === 'following' && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(() => unfollow(p.userId))}>Following · Unfollow</button>}
                {info.incoming === 'requested' && (
                  <>
                    <button type="button" className="btn" disabled={busy} onClick={() => act(() => acceptFollower(p.userId))}>Accept their request</button>
                    <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(() => removeFollower(p.userId))}>Decline</button>
                  </>
                )}
                {info.incoming === 'following' && <span className="xsmall muted" style={{ alignSelf: 'center' }}>Follows you</span>}
              </div>
            )}
            {info && !self && info.outgoing !== 'following' && (
              <p className="xsmall muted">{info.outgoing === 'requested' ? 'Waiting for them to accept. ' : ''}You'll see the workouts they share once they accept your request.</p>
            )}
          </>
        )}
        {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
      </section>

      {posts && posts.length === 0 && <p className="small muted">No shared workouts yet.</p>}
      {posts?.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          onChanged={(np) => setPosts((list) => (list ?? []).map((x) => (x.id === np.id ? np : x)))}
          onDeleted={(id) => setPosts((list) => (list ?? []).filter((x) => x.id !== id))}
        />
      ))}
    </div>
  );
}
