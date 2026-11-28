import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../../data/db';
import { useExercises, useProfile } from '../../data/hooks';
import { deleteRoutine, exerciseMap, saveRoutine } from '../../data/training';
import type { PlannedSet, RoutineExercise, SetType } from '../../domain/training';
import { NumberInput } from '../../components/NumberInput';
import { Sheet } from '../../components/Sheet';
import { ExercisePicker } from './ExercisePicker';
import { fromDisplay, toDisplay, unitLabel } from '../../domain/weights';

const REST_OPTIONS = [30, 45, 60, 90, 120, 150, 180, 240, 300];
const NEXT_TYPE: Record<SetType, SetType> = { normal: 'warmup', warmup: 'drop', drop: 'normal' };
export const SET_TYPE_LABEL: Record<SetType, string> = { normal: 'Working', warmup: 'Warm-up', drop: 'Drop set' };

function defaultSets(kind: string): PlannedSet[] {
  if (kind === 'time') return [1, 2, 3].map(() => ({ type: 'normal' as const, durationSec: 60 }));
  return [1, 2, 3].map(() => ({ type: 'normal' as const, repsMin: 8, repsMax: 12 }));
}

/** TR-03 */
export function RoutineEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const profile = useProfile();
  const units = profile?.units ?? 'metric';
  const exercises = exerciseMap(useExercises() ?? []);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<RoutineExercise[]>([]);
  const [loaded, setLoaded] = useState(id === 'new');
  const [picking, setPicking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (id === 'new') return;
    void db.routines.get(Number(id)).then((r) => {
      if (r) {
        setName(r.name);
        setNotes(r.notes);
        setItems(r.exercises);
      }
      setLoaded(true);
    });
  }, [id]);

  const update = (i: number, patch: Partial<RoutineExercise>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const updateSet = (i: number, si: number, patch: Partial<PlannedSet>) =>
    setItems((xs) => xs.map((x, j) => (j === i ? { ...x, sets: x.sets.map((s, k) => (k === si ? { ...s, ...patch } : s)) } : x)));
  const move = (i: number, d: number) =>
    setItems((xs) => {
      const j = i + d;
      if (j < 0 || j >= xs.length) return xs;
      const copy = [...xs];
      [copy[i], copy[j]] = [copy[j]!, copy[i]!];
      return copy;
    });
  const toggleSuperset = (i: number) =>
    setItems((xs) => {
      const a = xs[i]!;
      const b = xs[i + 1];
      if (!b) return xs;
      const linked = a.supersetGroup !== undefined && a.supersetGroup === b.supersetGroup;
      const group = linked ? undefined : (a.supersetGroup ?? Math.max(0, ...xs.map((x) => x.supersetGroup ?? 0)) + 1);
      return xs.map((x, j) => (j === i + 1 ? { ...x, supersetGroup: group } : j === i && !linked ? { ...x, supersetGroup: group } : x));
    });

  const save = async () => {
    if (!name.trim()) {
      setError('Give the routine a name.');
      return;
    }
    if (items.length === 0) {
      setError('Add at least one exercise.');
      return;
    }
    await saveRoutine({ id: id === 'new' ? undefined : Number(id), name: name.trim(), notes, exercises: items });
    navigate('/train/routines');
  };

  if (!loaded) return null;

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 760 }}>
      <div className="field">
        <label htmlFor="r-name">Routine name</label>
        <input id="r-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Push A" />
      </div>

      {items.map((item, i) => {
        const ex = exercises.get(item.exerciseId);
        const kind = ex?.kind ?? 'weight';
        const inSuperset = item.supersetGroup !== undefined && (items[i - 1]?.supersetGroup === item.supersetGroup || items[i + 1]?.supersetGroup === item.supersetGroup);
        return (
          <section key={`${item.exerciseId}-${i}`} className={`ex-card stack${inSuperset ? ' superset' : ''}`} aria-label={ex?.name ?? item.exerciseId}>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <h3 className="spacer">{ex?.name ?? 'Unknown exercise'}</h3>
              <button type="button" className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${ex?.name} up`}>↑</button>
              <button type="button" className="icon-btn" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${ex?.name} down`}>↓</button>
              <button type="button" className="icon-btn" onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))} aria-label={`Remove ${ex?.name}`}>✕</button>
            </div>
            {inSuperset && <span className="tag tag-info" style={{ alignSelf: 'flex-start', cursor: 'default' }}>Superset</span>}
            <table className="sets">
              <thead>
                <tr>
                  <th scope="col">Set</th>
                  {kind === 'time' ? <th scope="col">Seconds</th> : <><th scope="col">Reps from</th><th scope="col">to</th></>}
                  {kind === 'weight' && <th scope="col">Start {unitLabel(units)}</th>}
                  <th scope="col"><span className="visually-hidden">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {item.sets.map((s, si) => (
                  <tr key={si}>
                    <td>
                      <button type="button" className={`set-label ${s.type}`} onClick={() => updateSet(i, si, { type: NEXT_TYPE[s.type] })} aria-label={`Set ${si + 1}, ${SET_TYPE_LABEL[s.type]}. Change type`}>
                        {s.type === 'warmup' ? 'W' : s.type === 'drop' ? 'D' : item.sets.slice(0, si + 1).filter((x) => x.type !== 'warmup').length}
                      </button>
                    </td>
                    {kind === 'time' ? (
                      <td><NumberInput className="cell-input" aria-label={`Set ${si + 1} seconds`} value={s.durationSec} onValue={(v) => updateSet(i, si, { durationSec: v })} decimals={0} /></td>
                    ) : (
                      <>
                        <td><NumberInput className="cell-input" aria-label={`Set ${si + 1} reps from`} value={s.repsMin} onValue={(v) => updateSet(i, si, { repsMin: v })} decimals={0} /></td>
                        <td><NumberInput className="cell-input" aria-label={`Set ${si + 1} reps to`} value={s.repsMax} onValue={(v) => updateSet(i, si, { repsMax: v })} decimals={0} /></td>
                      </>
                    )}
                    {kind === 'weight' && (
                      <td><NumberInput className="cell-input" aria-label={`Set ${si + 1} starting weight`} placeholder="last" value={toDisplay(s.weightKg, units)} onValue={(v) => updateSet(i, si, { weightKg: fromDisplay(v, units) })} /></td>
                    )}
                    <td><button type="button" className="icon-btn" onClick={() => update(i, { sets: item.sets.filter((_, k) => k !== si) })} aria-label={`Remove set ${si + 1}`} disabled={item.sets.length === 1}>−</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="xsmall muted">Tap a set number to switch between working (1, 2, 3), warm-up (W) and drop set (D). Leave weight empty to use last session's.</p>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-ghost" onClick={() => update(i, { sets: [...item.sets, { ...(item.sets[item.sets.length - 1] ?? { type: 'normal' }) }] })}>+ Add set</button>
              <label className="row small" style={{ gap: 6 }}>
                Rest
                <select className="input" style={{ width: 'auto', minHeight: 44 }} value={item.restSec} onChange={(e) => update(i, { restSec: Number(e.target.value) })}>
                  {REST_OPTIONS.map((r) => <option key={r} value={r}>{r < 60 ? `${r} s` : `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`}</option>)}
                </select>
              </label>
              {i < items.length - 1 && (
                <button type="button" className="btn btn-ghost" aria-pressed={item.supersetGroup !== undefined && items[i + 1]?.supersetGroup === item.supersetGroup} onClick={() => toggleSuperset(i)}>
                  {item.supersetGroup !== undefined && items[i + 1]?.supersetGroup === item.supersetGroup ? 'Unlink superset' : 'Superset with next'}
                </button>
              )}
            </div>
          </section>
        );
      })}

      <button type="button" className="btn btn-ghost" onClick={() => setPicking(true)}>+ Add exercises</button>

      <div className="field">
        <label htmlFor="r-notes">Notes (optional)</label>
        <textarea id="r-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      {error && <p role="alert" style={{ color: 'var(--critical)' }}>{error}</p>}
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
        <button type="button" className="btn spacer" onClick={save}>Save routine</button>
      </div>
      {id !== 'new' && (
        <button type="button" className="btn btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmDelete(true)}>Delete routine</button>
      )}

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(ids) => setItems((xs) => [...xs, ...ids.map((eid) => ({ exerciseId: eid, restSec: exercises.get(eid)?.kind === 'time' ? 60 : 120, sets: defaultSets(exercises.get(eid)?.kind ?? 'weight') }))])}
      />
      <Sheet open={confirmDelete} title="Delete this routine?" onClose={() => setConfirmDelete(false)}>
        <p>Your past workouts stay in History.</p>
        <button type="button" className="btn btn-danger" onClick={async () => { await deleteRoutine(Number(id)); navigate('/train/routines'); }}>Delete routine</button>
      </Sheet>
    </div>
  );
}
