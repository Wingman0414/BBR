import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useExercises, useFinishedWorkouts, useProfile } from '../../data/hooks';
import { saveCustomExercise } from '../../data/training';
import { EQUIPMENT, MUSCLES, LIST_PAGE, searchExercises, type Equip, type Exercise, type ExerciseKind, type Muscle } from '../../domain/exercises';
import { bestFor, exerciseHistory, formatDuration } from '../../domain/training';
import { distLabel, distToDisplay, formatLoad, formatSet } from '../../domain/weights';
import { Sheet } from '../../components/Sheet';
import { LiftChart } from './LiftChart';

const KIND_LABEL: Record<ExerciseKind, string> = { weight: 'Weight and reps', reps: 'Reps only', time: 'Time', distance: 'Distance and time' };

function CustomExerciseForm({ open, initial, onClose }: { open: boolean; initial?: Exercise; onClose: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [primary, setPrimary] = useState<Muscle>(initial?.primary ?? 'chest');
  const [equipment, setEquipment] = useState<Equip>(initial?.equipment ?? 'barbell');
  const [kind, setKind] = useState<ExerciseKind>(initial?.kind ?? 'weight');
  const [cue, setCue] = useState(initial?.cue ?? '');
  const [error, setError] = useState('');
  const all = useExercises() ?? [];

  const save = async () => {
    const clean = name.trim();
    if (!clean) return setError('Give the exercise a name.');
    if (all.some((x) => x.id !== initial?.id && x.name.toLowerCase() === clean.toLowerCase())) return setError('An exercise with that name already exists.');
    await saveCustomExercise({ id: initial?.id, name: clean, primary, secondary: initial?.secondary ?? [], equipment, kind, cue: cue.trim() || undefined });
    setError('');
    if (!initial) setName('');
    onClose();
  };

  return (
    <Sheet open={open} title={initial ? 'Edit exercise' : 'New exercise'} onClose={onClose}>
      <label className="field">
        <span>Name</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="row">
        <label className="field spacer">
          <span>Main muscle</span>
          <select className="input" value={primary} onChange={(e) => setPrimary(e.target.value as Muscle)}>
            {(MUSCLES.includes(primary) ? MUSCLES : [primary, ...MUSCLES]).map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
        <label className="field spacer">
          <span>Equipment</span>
          <select className="input" value={equipment} onChange={(e) => setEquipment(e.target.value as Equip)}>
            {EQUIPMENT.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Logged as</span>
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value as ExerciseKind)}>
          {(Object.keys(KIND_LABEL) as ExerciseKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
        </select>
      </label>
      <label className="field">
        <span>How-to note (optional)</span>
        <textarea className="input" value={cue} onChange={(e) => setCue(e.target.value)} />
      </label>
      {error && <p role="alert" style={{ color: 'var(--critical)' }}>{error}</p>}
      <button type="button" className="btn btn-block" onClick={() => void save()}>Save exercise</button>
    </Sheet>
  );
}

/** TR-06 library */
export function ExerciseLibrary() {
  const all = useExercises();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<Muscle | ''>('');
  const [equip, setEquip] = useState<Equip | ''>('');
  const [creating, setCreating] = useState(false);
  const results = useMemo(() => searchExercises(all ?? [], q, muscle, equip), [all, q, muscle, equip]);
  const [shown, setShown] = useState(LIST_PAGE);
  useEffect(() => setShown(LIST_PAGE), [q, muscle, equip]);

  return (
    <div className="stack" style={{ gap: 12, maxWidth: 720 }}>
      <div className="row">
        <input className="input spacer" type="search" placeholder="Search exercises" aria-label="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn" onClick={() => setCreating(true)}>New</button>
      </div>
      <div className="row">
        <select className="input" aria-label="Muscle" value={muscle} onChange={(e) => setMuscle(e.target.value as Muscle | '')}>
          <option value="">All muscles</option>
          {MUSCLES.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select className="input" aria-label="Equipment" value={equip} onChange={(e) => setEquip(e.target.value as Equip | '')}>
          <option value="">All equipment</option>
          {EQUIPMENT.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>
      <p className="xsmall muted" aria-live="polite">{results.length} exercise{results.length === 1 ? '' : 's'}</p>
      <section className="card">
        <ul className="list">
          {results.slice(0, shown).map((x) => (
            <li key={x.id}>
              <Link to={`/train/exercises/${x.id}`} className="list-row">
                <span className="spacer">
                  <span style={{ display: 'block', fontWeight: 500 }}>{x.name}</span>
                  <span className="small muted">{x.primary}{x.secondary.length ? ` + ${x.secondary.join(', ')}` : ''} · {x.equipment}{x.custom ? ' · yours' : ''}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {results.length > shown && (
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setShown((n) => n + LIST_PAGE * 4)}>
            Show more ({(results.length - shown).toLocaleString('en-US')} left)
          </button>
        )}
        {results.length === 0 && <p className="small muted">No matches. Use New to add your own.</p>}
      </section>
      <CustomExerciseForm open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

/** TR-07 */
export function ExerciseDetail() {
  const { id } = useParams();
  const all = useExercises();
  const finished = useFinishedWorkouts() ?? [];
  const units = useProfile()?.units ?? 'metric';
  const [editing, setEditing] = useState(false);
  if (!all) return null;
  const ex = all.find((x) => x.id === id);
  if (!ex) {
    return (
      <section className="card stack" style={{ maxWidth: 480 }}>
        <h2>Exercise not found</h2>
        <Link to="/train/exercises" className="btn" style={{ alignSelf: 'flex-start' }}>Back to Exercises</Link>
      </section>
    );
  }
  const sessions = finished.filter((w) => w.exercises.some((e) => e.exerciseId === ex.id));
  const best = bestFor(ex.id, finished);
  const fmtSet = (s: { weightKg?: number; reps?: number; durationSec?: number }) => formatSet(s, ex.kind, units);

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <div className="row">
        <div className="spacer">
          <h2>{ex.name}</h2>
          <p className="small muted">{[ex.primary, ...ex.secondary].join(', ')} · {ex.equipment} · {KIND_LABEL[ex.kind]}{ex.custom ? ' · yours' : ''}</p>
        </div>
        {ex.custom && <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)}>Edit</button>}
      </div>
      {ex.cue && <p className="card">{ex.cue}</p>}

      <section className="card stack" aria-labelledby="x-best">
        <span className="card-label" id="x-best">Your bests</span>
        {sessions.length === 0 ? (
          <p className="small muted">No sessions yet. Bests appear after your first workout with this exercise.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
            {ex.kind === 'weight' && (
              <>
                <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{formatLoad(best.weightKg, units) || '—'}</div><div className="xsmall muted">Heaviest weight</div></div>
              </>
            )}
            {(ex.kind === 'weight' || ex.kind === 'reps') && <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{best.reps}</div><div className="xsmall muted">Most reps in a set</div></div>}
            {ex.kind === 'distance' && <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{distToDisplay(best.distanceM, units)} {distLabel(units)}</div><div className="xsmall muted">Longest distance</div></div>}
            {ex.kind === 'time' && <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{formatDuration(best.durationSec * 1000)}</div><div className="xsmall muted">Longest set</div></div>}
            <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{sessions.length}</div><div className="xsmall muted">Sessions</div></div>
          </div>
        )}
      </section>

      {sessions.length > 0 && (
        <section className="card stack" aria-labelledby="x-chart">
          <span className="card-label" id="x-chart">Progress</span>
          <LiftChart points={exerciseHistory(ex.id, finished)} kind={ex.kind} units={units} />
        </section>
      )}

      {sessions.length > 0 && (
        <section className="card" aria-labelledby="x-hist">
          <span className="card-label" id="x-hist">History</span>
          <ul className="list">
            {sessions.slice(0, 20).map((w) => (
              <li key={w.id}>
                <Link to={`/train/history/${w.id}`} className="list-row">
                  <span className="spacer">
                    <span style={{ display: 'block', fontWeight: 500 }}>{new Date(w.startedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · {w.name}</span>
                    <span className="small muted tabular">{w.exercises.filter((e) => e.exerciseId === ex.id).flatMap((e) => e.sets).map(fmtSet).join(' · ')}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link to="/train/exercises" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>All exercises</Link>
      {ex.custom && <CustomExerciseForm key={ex.id + String(editing)} open={editing} initial={ex} onClose={() => setEditing(false)} />}
    </div>
  );
}
