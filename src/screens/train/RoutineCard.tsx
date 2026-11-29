import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Routine } from '../../data/db';
import type { Exercise } from '../../domain/exercises';
import { deleteRoutine, saveRoutine, startWorkout } from '../../data/training';
import { Sheet } from '../../components/Sheet';
import { daysLabel } from '../../domain/schedule';

interface Props {
  routine: Routine;
  exercises: Map<string, Exercise>;
  /** A workout is already running, so starting another is blocked. */
  busy: boolean;
  label?: string;
}

/** TR-02 routine card: name, exercises, menu and a full-width start button. */
export function RoutineCard({ routine, exercises, busy, label }: Props) {
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const names = routine.exercises.map((e) => exercises.get(e.exerciseId)?.name ?? 'Unknown exercise').join(', ');
  const start = async () => {
    await startWorkout(routine);
    navigate('/train/workout');
  };
  return (
    <article className="routine-card" aria-labelledby={`rc-${routine.id}`}>
      {label && <span className="card-label">{label}</span>}
      <div className="ex-head">
        <h3 id={`rc-${routine.id}`} className="spacer" style={{ fontSize: '1.125rem' }}>
          <Link to={`/train/routines/${routine.id}`} className="plain-link">{routine.name}</Link>
        </h3>
        <button type="button" className="icon-btn" aria-label={`Options for ${routine.name}`} onClick={() => setMenu(true)}>⋯</button>
      </div>
      {daysLabel(routine.days) && <span className="tag" style={{ alignSelf: 'flex-start' }}>{daysLabel(routine.days)}</span>}
      <p className="small muted clamp-2">{names || 'No exercises'}</p>
      {busy ? (
        <Link className="btn btn-soft btn-block" to="/train/workout">Workout in progress · resume</Link>
      ) : (
        <button type="button" className="btn btn-block" onClick={() => void start()} aria-label={`Start ${routine.name}`}>Start routine</button>
      )}
      <Sheet open={menu} title={routine.name} onClose={() => setMenu(false)}>
        <Link className="btn btn-ghost btn-block" to={`/train/routines/${routine.id}`}>Edit routine</Link>
        <button
          type="button"
          className="btn btn-ghost btn-block"
          onClick={async () => {
            await saveRoutine({ name: `${routine.name} (copy)`, notes: routine.notes, exercises: routine.exercises });
            setMenu(false);
          }}
        >
          Duplicate
        </button>
        <button type="button" className="btn btn-danger btn-block" onClick={() => { setMenu(false); setConfirm(true); }}>Delete routine</button>
      </Sheet>
      <Sheet open={confirm} title={`Delete ${routine.name}?`} onClose={() => setConfirm(false)}>
        <p>Your past workouts stay in History.</p>
        <button type="button" className="btn btn-danger btn-block" onClick={() => void deleteRoutine(routine.id!)}>Delete routine</button>
      </Sheet>
    </article>
  );
}
