import { Link, useNavigate } from 'react-router-dom';
import { useActiveWorkout, useFinishedWorkouts, useRoutines } from '../../data/hooks';
import { startWorkout } from '../../data/training';
import type { Routine } from '../../data/db';
import { formatDuration } from '../../domain/training';

/** Pick the routine done longest ago (or never), so a rotation runs itself. */
export function nextRoutine(routines: Routine[], lastDone: Map<number, number>): Routine | undefined {
  return [...routines].sort((a, b) => (lastDone.get(a.id!) ?? 0) - (lastDone.get(b.id!) ?? 0) || a.createdAt - b.createdAt)[0];
}

/** TR-01 */
export function TrainToday() {
  const navigate = useNavigate();
  const routines = useRoutines() ?? [];
  const finished = useFinishedWorkouts() ?? [];
  const active = useActiveWorkout();
  const lastDone = new Map<number, number>();
  for (const w of finished) if (w.routineId && !lastDone.has(w.routineId)) lastDone.set(w.routineId, w.startedAt);
  const next = nextRoutine(routines, lastDone);

  const start = async (r?: Routine) => {
    await startWorkout(r);
    navigate('/train/workout');
  };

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
        <>
          {next && (
            <div className="card stack">
              <span className="card-label">Up next</span>
              <h2>{next.name}</h2>
              <p className="small muted">{next.exercises.length} exercises{lastDone.get(next.id!) ? ` · last done ${new Date(lastDone.get(next.id!)!).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ' · not done yet'}</p>
              <button type="button" className="btn" onClick={() => start(next)}>Start {next.name}</button>
            </div>
          )}
          <button type="button" className={next ? 'btn btn-ghost' : 'btn'} onClick={() => start()}>Start empty workout</button>
        </>
      )}

      <section className="card">
        <div className="row" style={{ marginBottom: 4 }}>
          <h2 style={{ fontSize: '1.125rem' }} className="spacer">Routines</h2>
          <Link to="/train/routines/new" className="btn btn-ghost">New routine</Link>
        </div>
        {routines.length === 0 ? (
          <p className="small muted">No routines yet. Create one, or start an empty workout and add exercises as you go.</p>
        ) : (
          <ul className="list">
            {routines.map((r) => (
              <li key={r.id} className="row">
                <Link to={`/train/routines/${r.id}`} className="list-row spacer">
                  <span>
                    <span style={{ display: 'block', fontWeight: 500 }}>{r.name}</span>
                    <span className="small muted">{r.exercises.length} exercises</span>
                  </span>
                </Link>
                {!active && <button type="button" className="btn btn-ghost" onClick={() => start(r)} aria-label={`Start ${r.name}`}>Start</button>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
