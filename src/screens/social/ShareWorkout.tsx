import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Sheet } from '../../components/Sheet';
import { useSyncStatus } from '../../sync/controller';
import type { SharedRecap, SharedWorkout } from '../../domain/share';
import { deletePost, myPostForWorkout, shareWorkout, type MySharedPost } from '../../social/feed';
import { getMyProfile } from '../../social/profiles';

/**
 * SO-05 Share a finished workout with accepted followers. Workouts are private until you tap Share;
 * the post is a copy, so later edits change it only when you tap "Update post".
 */
export function ShareWorkout({ workoutUid, build, onShared, noun = 'workout', describe, options }: {
  workoutUid: string;
  build: () => SharedWorkout | SharedRecap;
  onShared?: (shared: boolean) => void;
  /** What is being shared, for the wording: "workout" or "recap". */
  noun?: string;
  /** What followers will see; defaults to the workout description. */
  describe?: (built: SharedWorkout | SharedRecap) => ReactNode;
  /** Extra choices shown in the share sheet. */
  options?: ReactNode;
}) {
  const { signedIn } = useSyncStatus();
  const [post, setPost] = useState<MySharedPost | null | undefined>(undefined);
  const [hasProfile, setHasProfile] = useState(true);
  const [open, setOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [comments, setComments] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    Promise.all([myPostForWorkout(workoutUid), getMyProfile()])
      .then(([p, profile]) => {
        if (!live) return;
        setPost(p);
        setHasProfile(!!profile);
        onShared?.(!!p);
      })
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not check sharing.'));
    return () => {
      live = false;
    };
  }, [signedIn, workoutUid, onShared]);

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

  const preview = open ? build() : null;

  return (
    <section className="card stack" aria-labelledby="w-share">
      <span className="card-label" id="w-share">Share</span>
      {!signedIn ? (
        <p className="small muted">Connect to the internet to share this {noun}.</p>
      ) : post === undefined ? (
        !error && <p className="small muted">Checking…</p>
      ) : !hasProfile ? (
        <>
          <p className="small muted">Set up your BBR profile first, so followers know who shared it.</p>
          <Link to="/settings/profile" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>Set up profile</Link>
        </>
      ) : (
        <>
          <p className="small muted">
            {post ? `Shared with your followers. Changes show in the post only after you update it.` : `Private. Only you can see this ${noun} until you share it with your accepted followers.`}
          </p>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setCaption(post?.caption ?? '');
                setComments(post?.commentsEnabled ?? true);
                setOpen(true);
              }}
            >
              {post ? 'Update post' : 'Share with followers'}
            </button>
            {post && (
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void run(async () => { await deletePost(post.id); setPost(null); onShared?.(false); })}>
                Stop sharing
              </button>
            )}
          </div>
        </>
      )}
      {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}

      <Sheet open={open} title={post ? `Update shared ${noun}` : 'Share with followers'} onClose={() => setOpen(false)}>
        {preview && <p className="small muted">{describe ? describe(preview) : 'v' in preview && preview.v === 1 ? describeWorkout(preview) : null}</p>}
        {options}
        <label className="field">
          <span>Caption (optional)</span>
          <textarea className="input" rows={3} maxLength={500} value={caption} onChange={(e) => setCaption(e.target.value)} />
        </label>
        <label className="choice">
          <input type="checkbox" checked={comments} onChange={(e) => setComments(e.target.checked)} />
          <span>Allow comments</span>
        </label>
        <button
          type="button"
          className="btn btn-block"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await shareWorkout(workoutUid, build(), caption, comments);
              setPost(await myPostForWorkout(workoutUid));
              onShared?.(true);
              setOpen(false);
            })
          }
        >
          {busy ? 'Sharing…' : post ? 'Update post' : 'Share'}
        </button>
        {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
      </Sheet>
    </section>
  );
}

function describeWorkout(w: SharedWorkout): string {
  return `Followers will see: ${w.name}, the date, duration, volume, ${w.exercises.length} ${w.exercises.length === 1 ? 'exercise' : 'exercises'} with sets, reps and weights${w.records.length ? ', and your new records' : ''}. Your notes, effort, body weight, food and check-ins are never shared.`;
}
