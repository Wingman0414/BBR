import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSyncStatus } from '../../sync/controller';
import { listFollows, loadFeed, PAGE_SIZE, type Post } from '../../social/feed';
import { getMyProfile, refreshMyStats } from '../../social/profiles';
import { useFinishedWorkouts } from '../../data/hooks';
import { trainingStats } from '../../domain/showcase';
import { amISuspended } from '../../social/safety';
import { PostCard } from './PostCard';

/** SO-03 Feed: your shared workouts and those of people you follow, newest first. */
export function Feed() {
  const { signedIn } = useSyncStatus();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [more, setMore] = useState(false);
  const [requests, setRequests] = useState(0);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [suspended, setSuspended] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const workouts = useFinishedWorkouts();

  // Keep published training stats current (only if the member shows them).
  useEffect(() => {
    if (signedIn && workouts) void refreshMyStats(trainingStats(workouts)).catch(() => {});
  }, [signedIn, workouts]);

  const load = useCallback(async () => {
    setError('');
    try {
      const [profile, first, followers, susp] = await Promise.all([getMyProfile(), loadFeed(), listFollows('followers'), amISuspended()]);
      setSuspended(susp);
      setHasProfile(!!profile);
      setPosts(first);
      setMore(first.length === PAGE_SIZE);
      setRequests(followers.filter((f) => f.status === 'pending').length);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the feed.');
    }
  }, []);

  useEffect(() => {
    if (signedIn) void load();
  }, [signedIn, load]);

  if (!signedIn) {
    return (
      <section className="card stack" style={{ maxWidth: 640 }}>
        <p className="small muted">The feed needs a connection. Your training and food logs keep working offline.</p>
      </section>
    );
  }

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 640 }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        <Link to="/people" className="btn btn-ghost">Find people</Link>
        {requests > 0 && (
          <Link to="/people" className="btn" aria-label={`${requests} follow ${requests === 1 ? 'request' : 'requests'}`}>
            {requests} follow {requests === 1 ? 'request' : 'requests'}
          </Link>
        )}
        <span className="spacer" />
        <button type="button" className="btn btn-ghost" onClick={() => void load()}>Refresh</button>
      </div>

      {suspended && (
        <section className="card stack" role="note">
          <p className="small">Your BBR Connect account is suspended after a report. Others can't see your profile or posts, and you can't post, follow, like or comment. Your training and food logs are not affected.</p>
        </section>
      )}

      {hasProfile === false && (
        <section className="card stack">
          <p className="small">Set up your BBR profile so people can find and follow you.</p>
          <Link to="/settings/profile" className="btn" style={{ alignSelf: 'flex-start' }}>Set up profile</Link>
        </section>
      )}

      {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
      {posts === null && !error && <p className="small muted">Loading…</p>}
      {posts && posts.length === 0 && (
        <section className="card stack">
          <p className="small">Nothing here yet.</p>
          <p className="small muted">Share a finished workout from Train › History, or follow people to see theirs. Only workouts you choose to share are ever shown.</p>
        </section>
      )}
      {posts?.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          onChanged={(np) => setPosts((list) => (list ?? []).map((x) => (x.id === np.id ? np : x)))}
          onDeleted={(id) => setPosts((list) => (list ?? []).filter((x) => x.id !== id))}
        />
      ))}
      {more && posts && (
        <button
          type="button"
          className="btn btn-ghost"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            loadFeed(posts.at(-1)?.createdAt)
              .then((next) => {
                setPosts([...posts, ...next]);
                setMore(next.length === PAGE_SIZE);
              })
              .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load more.'))
              .finally(() => setBusy(false));
          }}
        >
          Load more
        </button>
      )}
    </div>
  );
}
