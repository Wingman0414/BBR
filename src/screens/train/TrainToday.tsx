import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useActiveWorkout, useExercises, useFinishedWorkouts, useProfile, useRoutines } from '../../data/hooks';
import { PlateCalculator } from './PlateCalculator';
import { exerciseMap, startWorkout } from '../../data/training';
import { RoutineCard } from './RoutineCard';
import type { Routine } from '../../data/db';
import { formatDuration } from '../../domain/training';
import { localDay } from '../../domain/dates';
import { planForDay, WEEKDAY_NAMES } from '../../domain/schedule';

/** TR-01 */
export function TrainToday() {
  const navigate = useNavigate();
  const units = useProfile()?.units ?? 'metric';
  const [plates, setPlates] = useState(false);
  const routines = useRoutines() ?? [];
  const finished = useFinishedWorkouts() ?? [];
  const active = useActiveWorkout();
  const exercises = exerciseMap(useExercises() ?? []);
  const lastDone = new Map<number, number>();
  for (const w of finished) if (w.routineId && !lastDone.has(w.routineId)) lastDone.set(w.routineId, w.startedAt);
  const plan = planForDay(routines, localDay(), lastDone);
  const next = plan.kind === 'planned' || plan.kind === 'rotation' ? plan.routine : undefined;
  const nextLabel = plan.kind === 'planned'
    ? `Today · ${WEEKDAY_NAMES[plan.weekday]}`
    : `Up next${next && lastDone.get(next.id!) ? ` · last done ${new Date(lastDone.get(next.id!)!).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}`;

  const start = async (r?: Routine) => {
    await startWorkout(r);
    navigate('/train/workout');
  };

  // Today's planned routine (or next in the rotation) goes first, labelled.
  const ordered = next ? [next, ...routines.filter((r) => r.id !== next.id)] : routines;

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      {active ? (
        <div className="card stack" style={{ borderColor: 'var(--accent)' }}>
          <span className="card-label">In progress</span>
          <h2>{active.name}</h2>
          <p className="small muted">Started {formatDuration(Date.now() - active.startedAt)} ago</p>
          <Link className="btn" to="/train/workout">Resume workout</Link>
        </div>
      ) : (
        <button type="button" className="btn btn-soft btn-block" onClick={() => start()}>+ Start empty workout</button>
      )}

      {plan.kind === 'rest' && !active && (
        <p className="small muted">Rest day: nothing planned for {WEEKDAY_NAMES[plan.weekday]}. You can still start any routine below.</p>
      )}

      <div className="row">
        <Link to="/train/routines/new" className="btn btn-ghost spacer">New routine</Link>
        <Link to="/train/exercises" className="btn btn-ghost spacer">Exercises</Link>
      </div>
      <div className="row">
        <button type="button" className="btn btn-ghost spacer" onClick={() => setPlates(true)}>Plate calculator</button>
        <Link to="/recap" className="btn btn-ghost spacer">Weekly recap</Link>
      </div>
      <PlateCalculator open={plates} units={units} onClose={() => setPlates(false)} />

      {routines.length === 0 ? (
        <p className="small muted">No routines yet. Create one, or start an empty workout and add exercises as you go.</p>
      ) : (
        <section aria-labelledby="my-routines" className="stack">
          <h2 id="my-routines" className="small muted" style={{ fontWeight: 500 }}>My routines ({routines.length})</h2>
          <div className="routine-grid">
            {ordered.map((r) => (
              <RoutineCard key={r.id} routine={r} exercises={exercises} busy={!!active} label={!active && r.id === next?.id ? nextLabel : undefined} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
