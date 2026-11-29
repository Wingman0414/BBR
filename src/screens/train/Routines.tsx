import { Link } from 'react-router-dom';
import { useActiveWorkout, useExercises, useRoutines } from '../../data/hooks';
import { exerciseMap } from '../../data/training';
import { RoutineCard } from './RoutineCard';
import { WeeklyPlan } from './WeeklyPlan';

/** TR-02 */
export function Routines() {
  const routines = useRoutines() ?? [];
  const exercises = exerciseMap(useExercises() ?? []);
  const active = useActiveWorkout();
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <Link to="/train/routines/new" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>+ New routine</Link>
      {routines.length === 0 ? (
        <p className="muted">No routines yet. A routine is a saved list of exercises and sets, like "Push A" or "Full body".</p>
      ) : (
        <>
          <WeeklyPlan routines={routines} />
          <h2 className="small muted" style={{ fontWeight: 500 }}>My routines ({routines.length})</h2>
          <div className="routine-grid">
            {routines.map((r) => <RoutineCard key={r.id} routine={r} exercises={exercises} busy={!!active} />)}
          </div>
        </>
      )}
    </div>
  );
}
