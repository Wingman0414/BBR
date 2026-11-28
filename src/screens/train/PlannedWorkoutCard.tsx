import { Link, useNavigate } from 'react-router-dom';
import { useActiveWorkout, useFinishedWorkouts, useRoutines } from '../../data/hooks';
import { startWorkout } from '../../data/training';
import { localDay } from '../../domain/dates';
import { nextRoutine } from './TrainToday';

/** Home card: today's workout if done, the running one, or the next routine in rotation. */
export function PlannedWorkoutCard() {
  const navigate = useNavigate();
  const routines = useRoutines();
  const finished = useFinishedWorkouts();
  const active = useActiveWorkout();
  if (routines === undefined || finished === undefined || active === undefined) return <section className="card" aria-label="Planned workout" />;

  const lastDone = new Map<number, number>();
  for (const w of finished) if (w.routineId && !lastDone.has(w.routineId)) lastDone.set(w.routineId, w.startedAt);
  const next = nextRoutine(routines, lastDone);
  const today = finished.find((w) => w.day === localDay());

  return (
    <section className="card stack" aria-labelledby="h-workout">
      <span className="card-label" id="h-workout">{active ? 'Workout in progress' : today ? 'Trained today' : 'Planned workout'}</span>
      {active ? (
        <>
          <h2 style={{ fontSize: '1.25rem' }}>{active.name}</h2>
          <Link className="btn" to="/train/workout">Resume</Link>
        </>
      ) : today ? (
        <>
          <h2 style={{ fontSize: '1.25rem' }}>{today.name}</h2>
          <Link className="small" to={`/train/history/${today.id}`}>See summary</Link>
        </>
      ) : next ? (
        <>
          <h2 style={{ fontSize: '1.25rem' }}>{next.name}</h2>
          <p className="small muted">{next.exercises.length} exercises · next in your rotation</p>
          <button type="button" className="btn" onClick={async () => { await startWorkout(next); navigate('/train/workout'); }}>Start {next.name}</button>
        </>
      ) : (
        <>
          <p className="small muted">No routines yet.</p>
          <Link className="btn btn-ghost" to="/train/routines/new">Create a routine</Link>
        </>
      )}
    </section>
  );
}
