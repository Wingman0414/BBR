import { Link } from 'react-router-dom';
import { useRoutines } from '../../data/hooks';

/** TR-02 */
export function Routines() {
  const routines = useRoutines() ?? [];
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <Link to="/train/routines/new" className="btn" style={{ alignSelf: 'flex-start' }}>New routine</Link>
      {routines.length === 0 ? (
        <p className="muted">No routines yet. A routine is a saved list of exercises and sets, like "Push A" or "Full body".</p>
      ) : (
        <ul className="list card">
          {routines.map((r) => (
            <li key={r.id}>
              <Link to={`/train/routines/${r.id}`} className="list-row">
                <span className="spacer">
                  <span style={{ display: 'block', fontWeight: 500 }}>{r.name}</span>
                  <span className="small muted">{r.exercises.length} exercises · {r.exercises.reduce((n, e) => n + e.sets.length, 0)} sets</span>
                </span>
                <span className="muted" aria-hidden="true">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
