import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../../data/db';
import { useExercises, useFinishedWorkouts, useProfile } from '../../data/hooks';
import { deleteRoutine, exerciseMap, saveRoutine } from '../../data/training';
import { EQUIPMENT_BY_SETUP, substitutes, type ExerciseKind } from '../../domain/exercises';
import { previousSets, type PlannedSet, type RoutineExercise, type SetType } from '../../domain/training';
import { Sheet } from '../../components/Sheet';
import { GripIcon } from '../../components/Icons';
import { moveItem, useDragReorder } from '../../hooks/useDragReorder';
import { ExercisePicker } from './ExercisePicker';
import { PastePlan } from './PastePlan';
import { ExerciseChips } from './ExerciseChips';
import { SET_TYPE_LABEL, SetTable } from './SetTable';

export { SET_TYPE_LABEL };

export function defaultSets(kind: ExerciseKind): PlannedSet[] {
  if (kind === 'time') return [1, 2, 3].map(() => ({ type: 'normal' as const, durationSec: 60 }));
  if (kind === 'distance') return [{ type: 'normal' }];
  return [1, 2, 3].map(() => ({ type: 'normal' as const, repsMin: 8, repsMax: 12 }));
}
export const defaultRest = (kind: ExerciseKind) => (kind === 'distance' ? 0 : kind === 'time' ? 60 : 120);

/** TR-03 */
export function RoutineEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const profile = useProfile();
  const units = profile?.units ?? 'metric';
  const exerciseList = useExercises();
  const exercises = exerciseMap(exerciseList ?? []);
  const history = useFinishedWorkouts() ?? [];
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<RoutineExercise[]>([]);
  const [loaded, setLoaded] = useState(id === 'new');
  const [picking, setPicking] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [exMenu, setExMenu] = useState<number | null>(null);
  const [swapIndex, setSwapIndex] = useState<number | null>(null);
  const swapTarget = swapIndex !== null ? exercises.get(items[swapIndex]?.exerciseId ?? '') : undefined;
  const [setMenu, setSetMenu] = useState<{ ei: number; si: number } | null>(null);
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
  const reorder = useDragReorder(
    items.map((x) => x.exerciseId),
    (from, to) => setItems((xs) => moveItem(xs, from, to)),
  );
  const linkedWithNext = (i: number) => items[i]?.supersetGroup !== undefined && items[i + 1]?.supersetGroup === items[i]?.supersetGroup;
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
    if (!name.trim()) return setError('Give the routine a name.');
    if (items.length === 0) return setError('Add at least one exercise.');
    await saveRoutine({ id: id === 'new' ? undefined : Number(id), name: name.trim(), notes, exercises: items });
    navigate('/train/routines');
  };

  if (!loaded) return null;
  const menuItem = exMenu !== null ? items[exMenu] : undefined;
  const menuName = menuItem ? (exercises.get(menuItem.exerciseId)?.name ?? 'Exercise') : 'Exercise';
  const menuSet = setMenu ? items[setMenu.ei]?.sets[setMenu.si] : undefined;

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 760 }}>
      <div className="field">
        <label htmlFor="r-name">Routine name</label>
        <input id="r-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Monday - Shoulders + Abs" />
      </div>

      <div ref={reorder.listRef} className={`reorder-list${reorder.dragging !== null ? ' reordering' : ''}`} style={{ gap: 16 }}>
      {items.map((item, i) => {
        const ex = exercises.get(item.exerciseId);
        const exName = ex?.name ?? 'Unknown exercise';
        const inSuperset = item.supersetGroup !== undefined && (items[i - 1]?.supersetGroup === item.supersetGroup || linkedWithNext(i));
        return (
          <section key={`${item.exerciseId}-${i}`} data-reorder-item className={`ex-card stack${inSuperset ? ' superset' : ''}${reorder.dragging === i ? ' dragging' : ''}`} aria-label={exName}>
            <div className="ex-head" {...reorder.holdProps(i)}>
              <button className="drag-handle" {...reorder.handleProps(i, exName)}><GripIcon width={20} height={20} /></button>
              <h3 className="ex-name">{exName}</h3>
              {inSuperset && <span className="tag tag-info">Superset</span>}
              <button type="button" className="btn btn-soft btn-sm swap-btn" aria-label={`Swap ${exName}`} onClick={() => setSwapIndex(i)}>⇄ Swap</button>
              <button type="button" className="icon-btn" onClick={() => setExMenu(i)} aria-label={`Options for ${exName}`}>⋮</button>
            </div>
            <ExerciseChips name={exName} restSec={item.restSec} notes={item.notes} onRest={(r) => update(i, { restSec: r })} onNotes={(n) => update(i, { notes: n })} />
            <SetTable
              mode="plan"
              kind={ex?.kind ?? 'weight'}
              units={units}
              name={exName}
              sets={item.sets}
              previous={previousSets(item.exerciseId, history)}
              onChange={(si, patch) => updateSet(i, si, patch)}
              onSetMenu={(si) => setSetMenu({ ei: i, si })}
            />
            <button type="button" className="btn btn-soft btn-block" onClick={() => update(i, { sets: [...item.sets, { ...(item.sets[item.sets.length - 1] ?? { type: 'normal' }) }] })}>
              + Add set
            </button>
          </section>
        );
      })}
      </div>

      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-ghost spacer" onClick={() => setPicking(true)}>+ Add exercises</button>
        <button type="button" className="btn btn-ghost spacer" onClick={() => setPasting(true)}>Paste a plan</button>
      </div>

      <div className="field">
        <label htmlFor="r-notes">Routine notes (optional)</label>
        <textarea id="r-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <p className="xsmall muted">Hold an exercise's name and drag to reorder. Tap a set number to make it a warm-up or drop set. Leave weight empty to start from last session's.</p>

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
        onPick={(ids) => setItems((xs) => [...xs, ...ids.map((eid) => { const k = exercises.get(eid)?.kind ?? 'weight'; return { exerciseId: eid, restSec: defaultRest(k), sets: defaultSets(k) }; })])}
      />

      <ExercisePicker
        open={swapIndex !== null}
        title={swapTarget ? `Swap ${swapTarget.name}` : 'Swap exercise'}
        multiple={false}
        suggested={swapTarget ? substitutes(swapTarget, exerciseList ?? [], EQUIPMENT_BY_SETUP[profile?.equipment ?? 'commercial']) : undefined}
        hint="Keeps the sets, reps, rest and superset. If the new exercise is measured differently (for example by time), its sets start fresh."
        onClose={() => setSwapIndex(null)}
        onPick={([newId]) => {
          if (swapIndex === null || !newId) return;
          const k = exercises.get(newId)?.kind ?? 'weight';
          setItems((xs) => xs.map((x, j) => (j === swapIndex ? { ...x, exerciseId: newId, sets: k === (exercises.get(x.exerciseId)?.kind ?? 'weight') ? x.sets : defaultSets(k) } : x)));
        }}
      />

      <PastePlan
        open={pasting}
        exercises={exerciseList ?? []}
        defaultRest={defaultRest}
        onClose={() => setPasting(false)}
        onAdd={(added, title) => {
          setItems((xs) => [...xs, ...added]);
          if (title) setName((n) => n || title.slice(0, 80));
          setError('');
        }}
      />

      <Sheet open={exMenu !== null} title={menuName} onClose={() => setExMenu(null)}>
        {exMenu !== null && (
          <>
            {exMenu < items.length - 1 && (
              <button type="button" className="btn btn-ghost btn-block" onClick={() => { toggleSuperset(exMenu); setExMenu(null); }}>
                {linkedWithNext(exMenu) ? 'Unlink superset' : 'Superset with next exercise'}
              </button>
            )}
            <button type="button" className="btn btn-danger btn-block" onClick={() => { setItems((xs) => xs.filter((_, j) => j !== exMenu)); setExMenu(null); }}>Remove exercise</button>
          </>
        )}
      </Sheet>

      <Sheet open={setMenu !== null} title="Set options" onClose={() => setSetMenu(null)}>
        {menuSet && setMenu && (
          <>
            <div className="segmented" role="group" aria-label="Set type">
              {(['normal', 'warmup', 'drop'] as SetType[]).map((t) => (
                <button key={t} type="button" aria-pressed={menuSet.type === t} onClick={() => updateSet(setMenu.ei, setMenu.si, { type: t })}>{SET_TYPE_LABEL[t]}</button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-danger btn-block"
              disabled={(items[setMenu.ei]?.sets.length ?? 0) <= 1}
              onClick={() => { const { ei, si } = setMenu; update(ei, { sets: items[ei]!.sets.filter((_, k) => k !== si) }); setSetMenu(null); }}
            >
              Delete set
            </button>
          </>
        )}
      </Sheet>

      <Sheet open={confirmDelete} title="Delete this routine?" onClose={() => setConfirmDelete(false)}>
        <p>Your past workouts stay in History.</p>
        <button type="button" className="btn btn-danger" onClick={async () => { await deleteRoutine(Number(id)); navigate('/train/routines'); }}>Delete routine</button>
      </Sheet>
    </div>
  );
}
