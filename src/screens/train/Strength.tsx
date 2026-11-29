import { Link } from 'react-router-dom';
import { useExercises, useFinishedWorkouts, useProfile } from '../../data/hooks';
import { exerciseMap } from '../../data/training';
import { bestFor, formatDuration } from '../../domain/training';
import { distLabel, distToDisplay, formatLoad } from '../../domain/weights';
import { formatVolumeLoad } from './History';
import { workoutVolumeKg } from '../../domain/training';
import { MuscleMap } from '../progress/MuscleMap';

/** PR-01 Strength view: bests per exercise and weekly volume. */
export function StrengthView() {
  const finished = useFinishedWorkouts() ?? [];
  const exercises = exerciseMap(useExercises() ?? []);
  const units = useProfile()?.units ?? 'metric';
  if (finished.length === 0) {
    return <p className="card muted small">Finish a workout to see your bests here.</p>;
  }
  const lastDone = new Map<string, number>();
  for (const w of finished) for (const ex of w.exercises) if (!lastDone.has(ex.exerciseId)) lastDone.set(ex.exerciseId, w.startedAt);
  const weekAgo = Date.now() - 7 * 86_400_000;
  const week = finished.filter((w) => w.startedAt >= weekAgo);

  return (
    <>
      <section className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }} aria-label="Last 7 days">
        <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{week.length}</div><div className="xsmall muted">Workouts, 7 days</div></div>
        <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{formatVolumeLoad(week.reduce((a, w) => a + workoutVolumeKg(w), 0), units)}</div><div className="xsmall muted">Volume, 7 days</div></div>
        <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{finished.length}</div><div className="xsmall muted">Workouts total</div></div>
      </section>
      <MuscleMap workouts={finished} exercises={exercises} />
      <section className="card" aria-labelledby="s-best">
        <span className="card-label" id="s-best">Bests by exercise</span>
        <ul className="list">
          {[...lastDone].map(([id, at]) => {
            const ex = exercises.get(id);
            const b = bestFor(id, finished);
            const value = ex?.kind === 'distance' ? `${distToDisplay(b.distanceM, units)} ${distLabel(units)}` : ex?.kind === 'time' ? formatDuration(b.durationSec * 1000) : ex?.kind === 'reps' || !b.e1rm ? `${b.reps} reps` : `${formatLoad(b.e1rm, units) || '—'} est. 1RM`;
            return (
              <li key={id}>
                <Link to={`/train/exercises/${id}`} className="list-row">
                  <span className="spacer">
                    <span style={{ display: 'block', fontWeight: 500 }}>{ex?.name ?? id}</span>
                    <span className="small muted">Last {new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                  </span>
                  <span className="tabular">{value}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="xsmall muted">Estimated 1RM is calculated from your sets (Epley), not a tested max. Tap an exercise to see its progress chart.</p>
      </section>
    </>
  );
}
