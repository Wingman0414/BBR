import { useState } from 'react';
import { CardIcon } from '../../components/CardIcon';
import { TrainIcon } from '../../components/Icons';
import { Link, useNavigate } from 'react-router-dom';
import { useActiveWorkout, useExercises, useFinishedWorkouts, useRoutines } from '../../data/hooks';
import { exerciseMap, startWorkout } from '../../data/training';
import type { Routine } from '../../data/db';
import { localDay } from '../../domain/dates';
import { nextPlanned, planForDay, WEEKDAY_NAMES } from '../../domain/schedule';
import { Sheet } from '../../components/Sheet';

const SHOWN = 3;

/** Home card: the running workout, today's finished one, today's planned routine, a rest day, or the next in rotation. */
export function PlannedWorkoutCard() {
  const navigate = useNavigate();
  const routines = useRoutines();
  const finished = useFinishedWorkouts();
  const active = useActiveWorkout();
  const exercises = exerciseMap(useExercises() ?? []);
  const [swapping, setSwapping] = useState(false);
  if (routines === undefined || finished === undefined || active === undefined) return <section className="card" aria-label="Planned workout" />;

  const lastDone = new Map<number, number>();
  for (const w of finished) if (w.routineId && !lastDone.has(w.routineId)) lastDone.set(w.routineId, w.startedAt);
  const todayKey = localDay();
  const plan = planForDay(routines, todayKey, lastDone);
  const today = finished.find((w) => w.day === todayKey);
  const start = async (r: Routine) => {
    await startWorkout(r);
    navigate('/train/workout');
  };
  const label = active ? 'Workout in progress' : today ? 'Trained today' : plan.kind === 'planned' ? "Today's workout" : plan.kind === 'rest' ? 'Rest day' : 'Planned workout';

  if (!active && !today && (plan.kind === 'planned' || plan.kind === 'rotation')) {
    const r = plan.routine;
    const more = r.exercises.length - SHOWN;
    return (
      <section className="card stack" aria-labelledby="h-workout">
        <div className="row">
          <CardIcon Icon={TrainIcon} />
          <span className="card-label spacer" id="h-workout">{label}</span>
          {plan.kind === 'planned' && <span className="tag tag-info">{WEEKDAY_NAMES[plan.weekday]} plan</span>}
        </div>
        <h2 style={{ fontSize: '1.25rem' }}>{r.name}</h2>
        <ol className="plan-list small" aria-label={`Exercises in ${r.name}`}>
          {r.exercises.slice(0, SHOWN).map((e, i) => (
            <li key={`${e.exerciseId}-${i}`}><span className="plan-num num" aria-hidden="true">{i + 1}</span>{exercises.get(e.exerciseId)?.name ?? 'Exercise'}</li>
          ))}
        </ol>
        <p className="xsmall muted">
          {[more > 0 && `+ ${more} more`, plan.kind === 'rotation' && 'next in your rotation'].filter(Boolean).join(' · ') || `${r.exercises.length} ${r.exercises.length === 1 ? 'exercise' : 'exercises'}`}
        </p>
        <button type="button" className="btn" onClick={() => void start(r)}>Start {r.name}</button>
        {routines.length > 1 && (
          <button type="button" className="btn btn-ghost" style={{ minHeight: 36, fontSize: '0.875rem' }} onClick={() => setSwapping(true)}>Not feeling it? Swap routine</button>
        )}
        {plan.kind === 'rotation' && <Link className="small" to="/train/routines">Plan routines by day of the week</Link>}
        <Sheet open={swapping} title="Swap today's routine" onClose={() => setSwapping(false)}>
          <p className="small muted">Starts the routine you pick. Your weekly plan stays the same.</p>
          <div className="stack" style={{ gap: 8 }}>
            {routines.filter((x) => x.id !== r.id).map((x) => (
              <button key={x.id} type="button" className="btn btn-ghost btn-block" onClick={() => void start(x)}>Start {x.name}</button>
            ))}
          </div>
        </Sheet>
      </section>
    );
  }

  const next = plan.kind === 'rest' ? nextPlanned(routines, todayKey) : undefined;
  return (
    <section className="card stack" aria-labelledby="h-workout">
      <div className="card-head"><CardIcon Icon={TrainIcon} /><span className="card-label" id="h-workout">{label}</span></div>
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
      ) : plan.kind === 'rest' ? (
        <>
          <h2 style={{ fontSize: '1.25rem' }}>Recover today</h2>
          {next && (
            <p className="small muted">
              Next up: <b style={{ color: 'var(--text)' }}>{next.routine.name}</b> {next.inDays === 1 ? 'tomorrow' : `on ${WEEKDAY_NAMES[next.weekday]}`}.
            </p>
          )}
          <Link className="btn btn-ghost" to="/train">Train anyway</Link>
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
