import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useProfile } from '../../data/hooks';
import { formatDuration } from '../../domain/training';
import { formatSet } from '../../domain/weights';
import type { SharedExercise, SharedRecap, SharedWorkout } from '../../domain/share';
import type { UnitSystem } from '../../domain/units';
import { formatVolumeLoad } from '../train/History';
import { addComment, deleteComment, deletePost, loadComments, setLiked, type Comment, type Post } from '../../social/feed';
import { Badge } from './Badge';
import { ReportSheet } from './ReportSheet';
import { ClockIcon, CommentIcon, HeartIcon, LayersIcon, TrainIcon, TrophyIcon } from '../../components/Icons';
import type { ReportTarget } from '../../social/safety';

export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function bestSetText(ex: SharedExercise, units: 'metric' | 'imperial'): string {
  const working = ex.sets.filter((s) => s.type !== 'warmup');
  const sets = working.length ? working : ex.sets;
  const score = (s: (typeof sets)[number]) => (s.weightKg ?? 0) * 1000 + (s.reps ?? 0) + (s.distanceM ?? 0) + (s.durationSec ?? 0);
  const best = sets.reduce((a, b) => (score(b) > score(a) ? b : a), sets[0]!);
  return `${working.length || sets.length} ${working.length === 1 || (!working.length && sets.length === 1) ? 'set' : 'sets'} · best ${formatSet(best, ex.kind, units)}`;
}

/** SO-04 One shared workout in the feed: summary, likes and comments. */
export function PostCard({ post, onChanged, onDeleted }: { post: Post; onChanged: (p: Post) => void; onDeleted: (id: string) => void }) {
  const units = useProfile()?.units ?? 'metric';
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reporting, setReporting] = useState<{ type: ReportTarget; id: string; label: string } | null>(null);
  const title = post.recap?.name ?? post.workout?.name ?? 'Post';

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

  const toggleComments = () =>
    void run(async () => {
      if (open) return setOpen(false);
      setComments(await loadComments(post.id));
      setOpen(true);
    });

  return (
    <article className="card stack post-card" aria-label={`${post.author.displayName}: ${title}`}>
      <header className="row" style={{ gap: 10, alignItems: 'center' }}>
        <Badge name={post.author.displayName} size={44} />
        <div className="spacer" style={{ minWidth: 0 }}>
          <Link to={post.mine ? '/settings' : `/people/${post.author.username}`} style={{ fontWeight: 600, color: 'inherit' }}>{post.author.displayName}</Link>
          <div className="xsmall muted">@{post.author.username} · {timeAgo(post.createdAt)}</div>
        </div>
        {post.mine ? (
          <button type="button" className="btn btn-ghost" style={{ padding: '4px 10px' }} onClick={() => setConfirmDelete((v) => !v)} aria-expanded={confirmDelete}>
            Delete
          </button>
        ) : (
          <button type="button" className="btn btn-ghost" style={{ padding: '4px 10px' }} onClick={() => setReporting({ type: 'post', id: post.id, label: 'post' })} aria-label={`Report post by ${post.author.displayName}`}>
            Report
          </button>
        )}
      </header>
      {post.hidden && <p className="small" role="note" style={{ color: 'var(--warning)' }}>Hidden by a BBR moderator after a report. Only you can see it.</p>}
      {confirmDelete && (
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span className="small">Delete this post? Your workout stays in your history.</span>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void run(async () => { await deletePost(post.id); onDeleted(post.id); })}>Delete post</button>
        </div>
      )}

      {post.caption && <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{post.caption}</p>}

      {post.recap ? <RecapBody r={post.recap} units={units} /> : post.workout ? <WorkoutBody w={post.workout} units={units} /> : null}

      <div className="post-actions">
        <button
          type="button"
          className="action-btn"
          aria-label={`${post.likedByMe ? 'Liked' : 'Like'} · ${post.likes}`}
          aria-pressed={post.likedByMe}
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const liked = !post.likedByMe;
              onChanged({ ...post, likedByMe: liked, likes: post.likes + (liked ? 1 : -1) });
              try {
                await setLiked(post.id, liked);
              } catch (e) {
                onChanged(post);
                throw e;
              }
            })
          }
        >
          <HeartIcon />
          <span className="tabular">{post.likes}</span>
        </button>
        <button type="button" className="action-btn" aria-label={`Comments · ${post.comments}`} aria-expanded={open} onClick={toggleComments} disabled={busy}>
          <CommentIcon />
          <span className="tabular">{post.comments}</span>
        </button>
      </div>

      {open && comments && (
        <section className="stack" style={{ gap: 8 }} aria-label="Comments">
          {comments.length === 0 && <p className="small muted">No comments yet.</p>}
          {comments.map((c) => (
            <div key={c.id} className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
              <span className="spacer" style={{ minWidth: 0 }}>
                <b className="small">{c.author.displayName}</b> <span className="xsmall muted">{timeAgo(c.createdAt)}</span>
                <p className="small" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{c.body}</p>
              </span>
              {!c.mine && (
                <button type="button" className="btn btn-ghost" style={{ padding: '2px 8px' }} aria-label={`Report comment by ${c.author.displayName}`} onClick={() => setReporting({ type: 'comment', id: c.id, label: 'comment' })}>
                  Report
                </button>
              )}
              {(c.mine || post.mine) && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: '2px 8px' }}
                  aria-label={`Delete comment by ${c.author.displayName}`}
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await deleteComment(c.id);
                      setComments((list) => (list ?? []).filter((x) => x.id !== c.id));
                      onChanged({ ...post, comments: post.comments - 1 });
                    })
                  }
                >
                  Delete
                </button>
              )}
            </div>
          ))}
          {post.commentsEnabled ? (
            <form
              className="row"
              style={{ gap: 8, alignItems: 'flex-end' }}
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  await addComment(post.id, draft);
                  setDraft('');
                  setComments(await loadComments(post.id));
                  onChanged({ ...post, comments: post.comments + 1 });
                });
              }}
            >
              <label className="field spacer">
                <span className="visually-hidden">Add a comment</span>
                <input className="input" placeholder="Add a comment" value={draft} maxLength={500} onChange={(e) => setDraft(e.target.value)} />
              </label>
              <button type="submit" className="btn" disabled={busy || !draft.trim()}>Post</button>
            </form>
          ) : (
            <p className="xsmall muted">Comments are off for this post.</p>
          )}
        </section>
      )}
      {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
    </article>
  );
}

function WorkoutBody({ w, units }: { w: SharedWorkout; units: UnitSystem }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? w.exercises : w.exercises.slice(0, 4);
  return (
    <>
      <div className="stack" style={{ gap: 2 }}>
        <h3 className="post-title">{w.name}</h3>
        <p className="xsmall muted">{new Date(w.startedAt).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</p>
      </div>

      <div className="post-meta" aria-label="Workout summary">
        <div className="stat-tile"><ClockIcon /><div className="stat-value">{formatDuration(w.durationMs)}</div><div className="xsmall">Time</div></div>
        <div className="stat-tile"><TrainIcon /><div className="stat-value">{w.volumeKg > 0 ? formatVolumeLoad(w.volumeKg, units) : '–'}</div><div className="xsmall">Volume</div></div>
        <div className="stat-tile"><LayersIcon /><div className="stat-value">{w.workingSets}</div><div className="xsmall">{w.workingSets === 1 ? 'Working set' : 'Working sets'}</div></div>
      </div>

      {w.records.length > 0 && (
        <ul className="chip-row" aria-label="Personal records">
          {w.records.slice(0, 4).map((r, i) => (
            <li key={i} className="chip"><TrophyIcon />PR {r.exercise}</li>
          ))}
        </ul>
      )}

      <ul className="ex-list">
        {shown.map((ex, i) => (
          <li key={i} className="ex-row">
            <span className="ex-num" aria-hidden="true">{i + 1}</span>
            <span className="spacer" style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontWeight: 600 }}>{ex.name}</span>
              <span className="small muted tabular">{bestSetText(ex, units)}</span>
            </span>
          </li>
        ))}
      </ul>
      {w.exercises.length > 4 && (
        <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show less' : `Show all ${w.exercises.length} exercises`}
        </button>
      )}

    </>
  );
}

/** A shared weekly recap: training totals and records; average calories only if the author opted in. */
function RecapBody({ r, units }: { r: SharedRecap; units: UnitSystem }) {
  return (
    <>
      <div className="stack" style={{ gap: 2 }}>
        <h3 className="post-title">{r.name}</h3>
        <p className="xsmall muted">{r.workouts} {r.workouts === 1 ? 'workout' : 'workouts'} this week</p>
      </div>

      <div className="post-meta" aria-label="Recap summary">
        <div className="stat-tile"><ClockIcon /><div className="stat-value">{formatDuration(r.durationMs)}</div><div className="xsmall">Time</div></div>
        <div className="stat-tile"><TrainIcon /><div className="stat-value">{r.volumeKg > 0 ? formatVolumeLoad(r.volumeKg, units) : '–'}</div><div className="xsmall">Volume</div></div>
        <div className="stat-tile"><LayersIcon /><div className="stat-value">{r.workingSets}</div><div className="xsmall">{r.workingSets === 1 ? 'Working set' : 'Working sets'}</div></div>
        {r.avgKcal !== undefined && (
          <div className="stat-tile"><div className="stat-value">{r.avgKcal.toLocaleString('en-US')}</div><div className="xsmall">Avg kcal a day</div></div>
        )}
      </div>

      {r.records.length > 0 && (
        <ul className="chip-row" aria-label="Personal records">
          {r.records.slice(0, 6).map((x, i) => (
            <li key={i} className="chip"><TrophyIcon />PR {x.exercise}</li>
          ))}
          {r.records.length > 6 && <li className="chip">+{r.records.length - 6} more</li>}
        </ul>
      )}
    </>
  );
}
