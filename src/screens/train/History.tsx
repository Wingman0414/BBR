import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { useExercises, useFinishedWorkouts, useProfile } from '../../data/hooks';
import { deleteWorkout, exerciseMap, updateWorkout } from '../../data/training';
import { completedSetCount, formatDuration, newRecords, progressionSuggestions, workoutVolumeKg, type PersonalRecord } from '../../domain/training';
import { distLabel, distToDisplay, formatLoad, formatSet, incrementKg, toDisplay, unitLabel } from '../../domain/weights';
import type { UnitSystem } from '../../domain/units';
import { Sheet } from '../../components/Sheet';
import { ShareWorkout } from '../social/ShareWorkout';
import { buildSharedWorkout } from '../../domain/share';
import { deletePostForWorkout } from '../../social/feed';

const dateLabel = (ms: number) => new Date(ms).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

export function formatVolumeLoad(kg: number, units: UnitSystem) {
  return `${Math.round(toDisplay(kg, units) ?? 0).toLocaleString('en-US')} ${unitLabel(units)}`;
}

export function recordText(r: PersonalRecord, units: UnitSystem) {
  if (r.kind === 'Most reps') return `${r.value} reps (was ${r.previous})`;
  if (r.kind === 'Longest distance') return `${distToDisplay(r.value, units)} ${distLabel(units)} (was ${distToDisplay(r.previous, units)})`;
  if (r.kind === 'Longest time') return `${formatDuration(r.value * 1000)} (was ${formatDuration(r.previous * 1000)})`;
  return `${formatLoad(r.value, units)} (was ${formatLoad(r.previous, units)})`;
}

/** TR-08 */
export function HistoryList() {
  const workouts = useFinishedWorkouts();
  const units = useProfile()?.units ?? 'metric';
  if (!workouts) return null;
  if (workouts.length === 0) {
    return (
      <section className="card stack" style={{ maxWidth: 560 }}>
        <h2 style={{ fontSize: '1.125rem' }}>No workouts yet</h2>
        <p className="small muted">Finished workouts show here with volume, sets and personal records.</p>
        <Link to="/train" className="btn" style={{ alignSelf: 'flex-start' }}>Start a workout</Link>
      </section>
    );
  }
  const months = new Map<string, typeof workouts>();
  for (const w of workouts) {
    const key = new Date(w.startedAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    months.set(key, [...(months.get(key) ?? []), w]);
  }
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      {[...months].map(([month, list]) => (
        <section key={month} className="card" aria-label={month}>
          <h2 className="card-label" style={{ marginBottom: 4 }}>{month} · {list.length} workout{list.length === 1 ? '' : 's'}</h2>
          <ul className="list">
            {list.map((w) => (
              <li key={w.id}>
                <Link to={`/train/history/${w.id}`} className="list-row">
                  <span className="spacer">
                    <span style={{ display: 'block', fontWeight: 500 }}>{w.name}</span>
                    <span className="small muted">
                      {dateLabel(w.startedAt)} · {formatDuration((w.finishedAt ?? w.startedAt) - w.startedAt)} · {completedSetCount(w)} sets · {formatVolumeLoad(workoutVolumeKg(w), units)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** TR-05 (finish summary) and TR-08 detail */
export function WorkoutDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const justFinished = (state as { justFinished?: boolean } | null)?.justFinished === true;
  const units = useProfile()?.units ?? 'metric';
  const exercises = exerciseMap(useExercises() ?? []);
  const workout = useLiveQuery(async () => (await db.workouts.get(Number(id))) ?? null, [id]);
  const finished = useFinishedWorkouts() ?? [];
  const routine = useLiveQuery(async () => (workout?.routineId ? ((await db.routines.get(workout.routineId)) ?? null) : null), [workout?.routineId]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [applied, setApplied] = useState<string[]>([]);
  const [shared, setShared] = useState(false);
  const [deletePostToo, setDeletePostToo] = useState(true);
  const [deleteError, setDeleteError] = useState('');
  const onShared = useCallback((v: boolean) => setShared(v), []);

  if (workout === undefined) return null;
  if (workout === null || workout.status !== 'done') {
    return (
      <section className="card stack" style={{ maxWidth: 480 }}>
        <h2>Workout not found</h2>
        <Link to="/train/history" className="btn" style={{ alignSelf: 'flex-start' }}>Back to History</Link>
      </section>
    );
  }

  const earlier = finished.filter((w) => w.startedAt < workout.startedAt);
  const kinds = Object.fromEntries([...exercises].map(([k, v]) => [k, v.kind]));
  const records = newRecords(workout, earlier, kinds);
  const suggestions = progressionSuggestions(workout, incrementKg(units));
  // Only the most recent session of a routine should drive suggestions.
  const isLatestOfRoutine = !finished.some((w) => w.routineId === workout.routineId && w.startedAt > workout.startedAt);

  const applySuggestion = async (exerciseId: string, toKg: number) => {
    if (!routine) return;
    await db.routines.update(routine.id!, {
      exercises: routine.exercises.map((re) => (re.exerciseId === exerciseId ? { ...re, sets: re.sets.map((s) => (s.type === 'normal' ? { ...s, weightKg: toKg } : s)) } : re)),
      updatedAt: Date.now(),
    });
    setApplied((a) => [...a, exerciseId]);
  };

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <div>
        {justFinished && <p className="card-label" style={{ color: 'var(--accent)' }}>Workout saved</p>}
        <h2>{workout.name}</h2>
        <p className="small muted">{dateLabel(workout.startedAt)}</p>
      </div>

      <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{formatDuration((workout.finishedAt ?? workout.startedAt) - workout.startedAt)}</div><div className="xsmall muted">Duration</div></div>
        <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{formatVolumeLoad(workoutVolumeKg(workout), units)}</div><div className="xsmall muted">Volume</div></div>
        <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{completedSetCount(workout)}</div><div className="xsmall muted">Working sets</div></div>
      </div>

      {records.length > 0 && (
        <section className="card stack" aria-labelledby="w-prs">
          <span className="card-label" id="w-prs">Personal records</span>
          <ul className="list">
            {records.map((r) => (
              <li key={`${r.exerciseId}-${r.kind}`} className="list-row">
                <span className="tag" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', cursor: 'default' }}>PR</span>
                <span className="spacer">
                  <span style={{ display: 'block', fontWeight: 500 }}>{exercises.get(r.exerciseId)?.name ?? r.exerciseId}</span>
                  <span className="small muted">{r.kind}: {recordText(r, units)}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="xsmall muted">Estimated 1RM uses the Epley formula on sets of 12 reps or fewer. It's an estimate, not a tested max.</p>
        </section>
      )}

      {suggestions.length > 0 && isLatestOfRoutine && (
        <section className="card stack" aria-labelledby="w-next">
          <span className="card-label" id="w-next">Suggestion for next time</span>
          <p className="small muted">You hit the top of the rep range on every working set. A small increase is a common next step; skip it if form slipped or the last reps were a grind.</p>
          <ul className="list">
            {suggestions.map((s) => (
              <li key={s.exerciseId} className="list-row">
                <span className="spacer">
                  <span style={{ display: 'block', fontWeight: 500 }}>{exercises.get(s.exerciseId)?.name ?? s.exerciseId}</span>
                  <span className="small muted">{formatLoad(s.fromKg, units)} → {formatLoad(s.toKg, units)}</span>
                </span>
                {routine && routine.exercises.some((re) => re.exerciseId === s.exerciseId) && (
                  applied.includes(s.exerciseId) ? (
                    <span className="small" style={{ color: 'var(--accent)' }}>Added to {routine.name}</span>
                  ) : (
                    <button type="button" className="btn btn-ghost" onClick={() => void applySuggestion(s.exerciseId, s.toKg)}>Use in {routine.name}</button>
                  )
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card stack" aria-labelledby="w-ex">
        <span className="card-label" id="w-ex">Exercises</span>
        {workout.exercises.map((ex, i) => {
          const info = exercises.get(ex.exerciseId);
          return (
            <div key={`${ex.exerciseId}-${i}`}>
              <Link to={`/train/exercises/${ex.exerciseId}`} style={{ fontWeight: 500, color: 'inherit' }}>{info?.name ?? ex.exerciseId}</Link>
              <p className="small muted tabular">
                {ex.sets.map((s) => formatSet(s, info?.kind ?? 'weight', units) + (s.type === 'warmup' ? ' (W)' : s.type === 'drop' ? ' (D)' : '') + (s.rpe ? ` @${s.rpe}` : '')).join(' · ')}
              </p>
            </div>
          );
        })}
      </section>

      {workout.uid && (
        <ShareWorkout
          workoutUid={workout.uid}
          onShared={onShared}
          build={() => buildSharedWorkout(workout, (eid) => { const x = exercises.get(eid); return x ? { name: x.name, kind: x.kind } : undefined; }, records)}
        />
      )}

      <section className="card stack" aria-labelledby="w-reflect">
        <span className="card-label" id="w-reflect">How it went</span>
        <label className="field">
          <span>Overall effort</span>
          <select className="input" value={workout.effort ?? ''} onChange={(e) => void updateWorkout(workout.id!, { effort: e.target.value ? Number(e.target.value) : undefined })}>
            <option value="">Not recorded</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={n}>{n} {n <= 3 ? '· easy' : n <= 6 ? '· moderate' : n <= 8 ? '· hard' : '· all-out'}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Notes</span>
          <textarea className="input" value={workout.notes} onChange={(e) => void updateWorkout(workout.id!, { notes: e.target.value })} />
        </label>
      </section>

      <div className="row" style={{ flexWrap: 'wrap' }}>
        <Link to="/train/history" className="btn btn-ghost">All workouts</Link>
        <span className="spacer" />
        <button type="button" className="btn btn-danger" onClick={() => setConfirmDelete(true)}>Delete workout</button>
      </div>

      <Sheet open={confirmDelete} title="Delete this workout?" onClose={() => setConfirmDelete(false)}>
        <p>It will be removed from History and from your records. This can't be undone.</p>
        {shared && (
          <label className="choice">
            <input type="checkbox" checked={deletePostToo} onChange={(e) => setDeletePostToo(e.target.checked)} />
            <span>Also delete the shared post</span>
          </label>
        )}
        <button
          type="button"
          className="btn btn-danger btn-block"
          onClick={async () => {
            setDeleteError('');
            if (shared && deletePostToo && workout.uid) {
              try {
                await deletePostForWorkout(workout.uid);
              } catch (e) {
                setDeleteError(`${e instanceof Error ? e.message : 'Could not delete the post.'} The workout was not deleted.`);
                return;
              }
            }
            await deleteWorkout(workout.id!);
            navigate('/train/history', { replace: true });
          }}
        >
          Delete workout
        </button>
        {deleteError && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{deleteError}</p>}
      </Sheet>
    </div>
  );
}
