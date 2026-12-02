import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useActiveWorkout, useExercises, useFinishedWorkouts, useProfile } from '../../data/hooks';
import type { Workout } from '../../data/db';
import { discardWorkout, exerciseMap, finishWorkout, getActiveWorkout, mutateWorkout, newWorkoutExercise, updateWorkout } from '../../data/training';
import { EQUIPMENT_BY_SETUP, substitutes } from '../../domain/exercises';
import { formatDuration, ghostScore, nextWeightSuggestion, prSets, previousSets, workoutVolumeKg, type LoggedSet, type SetType, type WorkoutExercise } from '../../domain/training';
import { SetList } from './SetList';
import { ExerciseThumb } from '../progress/MuscleMap';
import { formatVolumeLoad } from './History';
import { ClockIcon, GripIcon, PlusIcon, TrainIcon, TrophyIcon } from '../../components/Icons';
import { moveItem, useDragReorder } from '../../hooks/useDragReorder';
import { Sheet } from '../../components/Sheet';
import { ExercisePicker } from './ExercisePicker';
import { SET_TYPE_LABEL, repsText } from './SetTable';
import { ExerciseChips } from './ExerciseChips';
import { defaultRest } from './RoutineEditor';
import { formatLoad, formatSet, incrementKg } from '../../domain/weights';
import type { UnitSystem } from '../../domain/units';
import { PlateCalculator } from './PlateCalculator';
import { primeAlarm } from '../../notify/alarm';
import { syncRestAlarm } from '../../notify/push';
import { useRestPush } from '../../notify/useRestPush';
import './train.css';


/** Keeps the screen on while logging, where the browser allows it. */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = () => {
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (cancelled) void l.release();
          else lock = l;
        })
        .catch(() => undefined);
    };
    request();
    const onVisible = () => document.visibilityState === 'visible' && request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, [active]);
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

type SetMenu = { ei: number; si: number } | null;

/** TR-04 */
export function WorkoutLogger() {
  const workout = useActiveWorkout();
  if (workout === undefined) return null;
  if (workout === null) {
    return (
      <section className="card stack" style={{ maxWidth: 520 }}>
        <h2>No workout running</h2>
        <p className="muted small">Start one from a routine or start an empty workout.</p>
        <Link className="btn" to="/train" style={{ alignSelf: 'flex-start' }}>Go to Train</Link>
      </section>
    );
  }
  return <Logger workout={workout} />;
}

function Logger({ workout }: { workout: Workout }) {
  const id = workout.id!;
  const navigate = useNavigate();
  const profile = useProfile();
  const units = profile?.units ?? 'metric';
  const all = useExercises() ?? [];
  const exercises = exerciseMap(all);
  const history = useFinishedWorkouts() ?? [];
  const now = useNow(250);
  const [picking, setPicking] = useState(false);
  const [swapIndex, setSwapIndex] = useState<number | null>(null);
  const [exMenu, setExMenu] = useState<number | null>(null);
  const [setMenu, setSetMenu] = useState<SetMenu>(null);
  const [confirm, setConfirm] = useState<'finish' | 'discard' | null>(null);
  const [announce, setAnnounce] = useState('');
  const [hidden, setHidden] = useState<string[]>([]);
  const [plates, setPlates] = useState<{ ei: number; si: number } | null>(null);
  useWakeLock(true);

  // Rest timer, derived from the saved end time so it survives reloads.
  const restLeft = workout.restEndsAt ? Math.ceil((workout.restEndsAt - Math.max(now, Date.now())) / 1000) : null;
  const signalled = useRef<number | undefined>(undefined);
  const warned = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (restLeft === null || !workout.restEndsAt) return;
    if (restLeft === 10 && warned.current !== workout.restEndsAt) {
      warned.current = workout.restEndsAt;
      setAnnounce('10 seconds of rest left');
    }
    // The sound and clearing the timer happen in useRestAlarm (app shell), so they work on any screen.
    if (restLeft <= 0 && signalled.current !== workout.restEndsAt) {
      signalled.current = workout.restEndsAt;
      setAnnounce('Rest done');
    }
  }, [restLeft, workout.restEndsAt, id]);

  // The push that reaches a locked phone names the next exercise still to do.
  const nextUp = workout.exercises.find((ex) => ex.sets.some((st) => !st.done));
  useRestPush(workout.restEndsAt, nextUp ? exercises.get(nextUp.exerciseId)?.name : undefined);

  type Exs = WorkoutExercise[];
  const edit = (fn: (exs: Exs) => Exs, extra: Partial<Workout> = {}) => mutateWorkout(id, (w) => ({ exercises: fn(w.exercises), ...extra }));
  const patchSet = (ei: number, si: number, patch: Partial<LoggedSet>, extra?: Partial<Workout>) =>
    edit((exs) => exs.map((ex, i) => (i === ei ? { ...ex, sets: ex.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) } : ex)), extra);
  const patchExercise = (ei: number, patch: Partial<WorkoutExercise> | ((ex: WorkoutExercise) => Partial<WorkoutExercise>)) =>
    edit((exs) => exs.map((ex, i) => (i === ei ? { ...ex, ...(typeof patch === 'function' ? patch(ex) : patch) } : ex)));

  const reorder = useDragReorder(
    workout.exercises.map((ex) => ex.exerciseId),
    (from, to) => void edit((exs) => moveItem(exs, from, to)),
  );

  const toggleDone = (ei: number, si: number) => {
    const ex = workout.exercises[ei]!;
    const s = ex.sets[si]!;
    if (s.done) {
      void patchSet(ei, si, { done: false, doneAt: undefined });
      return;
    }
    // This tap unlocks sound on iPhone, so the alarm can play when rest ends.
    primeAlarm();
    // In a superset, rest starts after the last exercise of the round.
    const next = workout.exercises[ei + 1];
    const midSuperset = ex.supersetGroup !== undefined && next?.supersetGroup === ex.supersetGroup;
    const rest = midSuperset || ex.restSec === 0 ? {} : { restEndsAt: Date.now() + ex.restSec * 1000, restTotalSec: ex.restSec };
    void patchSet(ei, si, { done: true, doneAt: Date.now() }, rest);
  };

  const adjustRest = (delta: number) => {
    if (!workout.restEndsAt) return;
    const endsAt = Math.max(Date.now(), workout.restEndsAt + delta * 1000);
    void updateWorkout(id, { restEndsAt: endsAt, restTotalSec: Math.max(1, (workout.restTotalSec ?? 0) + delta) });
  };

  const addExercises = async (ids: string[]) => {
    const added = await Promise.all(ids.map((eid) => newWorkoutExercise(eid, defaultRest(exercises.get(eid)?.kind ?? 'weight'))));
    await edit((exs) => [...exs, ...added]);
  };

  const swap = async (ei: number, newId: string) => {
    const old = workout.exercises[ei]!;
    const fresh = await newWorkoutExercise(newId, old.restSec);
    // Keep the set count and types; done sets of the old exercise are not carried over.
    const sets = old.sets.map((s, i) => ({ ...(fresh.sets[i] ?? fresh.sets[fresh.sets.length - 1] ?? { type: 'normal' as SetType }), type: s.type, done: false, doneAt: undefined, rpe: undefined }));
    await patchExercise(ei, { exerciseId: newId, sets, repsMin: old.repsMin, repsMax: old.repsMax, supersetGroup: old.supersetGroup });
  };

  const unticked = workout.exercises.reduce((n, ex) => n + ex.sets.filter((s) => !s.done).length, 0);
  const doneCount = workout.exercises.reduce((n, ex) => n + ex.sets.filter((s) => s.done).length, 0);
  // Reads the saved workout, so a tick made a moment ago always counts.
  const tryFinish = async () => {
    const saved = await getActiveWorkout();
    const sets = (saved ?? workout).exercises.flatMap((ex) => ex.sets);
    if (sets.some((st) => !st.done) || !sets.some((st) => st.done)) setConfirm('finish');
    else await finish();
  };
  const finish = async () => {
    void syncRestAlarm(null);
    await finishWorkout(id);
    navigate(`/train/history/${id}`, { replace: true, state: { justFinished: true } });
  };

  const kindOf = (eid: string) => exercises.get(eid)?.kind ?? 'weight';
  const prFlags = workout.exercises.map((ex) => prSets(ex.exerciseId, ex.sets, history, kindOf(ex.exerciseId)));
  const prTotal = prFlags.reduce((n, f) => n + f.filter(Boolean).length, 0);
  const nextEi = workout.exercises.findIndex((ex) => ex.sets.some((st) => !st.done));
  const nextSi = nextEi >= 0 ? workout.exercises[nextEi]!.sets.findIndex((st) => !st.done) : -1;
  const nextName = nextEi >= 0 ? (exercises.get(workout.exercises[nextEi]!.exerciseId)?.name ?? 'Exercise') : '';

  const swapTarget = swapIndex !== null ? exercises.get(workout.exercises[swapIndex]?.exerciseId ?? '') : undefined;
  const available = EQUIPMENT_BY_SETUP[profile?.equipment ?? 'commercial'];
  const menuEx = exMenu !== null ? workout.exercises[exMenu] : undefined;
  const menuSet = setMenu ? workout.exercises[setMenu.ei]?.sets[setMenu.si] : undefined;

  return (
    <div className="logger">
      <section className="card w-summary" aria-label="Workout summary">
        <input
          className="input w-name"
          aria-label="Workout name"
          value={workout.name}
          onChange={(e) => void updateWorkout(id, { name: e.target.value })}
        />
        <div className="w-stats">
          <div>
            <ClockIcon width={26} height={26} />
            <span><small>Time</small><b className="tabular" aria-label={`Elapsed ${formatDuration(now - workout.startedAt)}`}>{formatDuration(now - workout.startedAt)}</b></span>
          </div>
          <div>
            <TrainIcon width={26} height={26} />
            <span><small>Volume</small><b className="tabular">{formatVolumeLoad(workoutVolumeKg(workout), units)}</b></span>
          </div>
          <div className="w-prs">
            <TrophyIcon width={26} height={26} />
            <span><small>PRs</small><b className="tabular">{prTotal}</b></span>
          </div>
        </div>
        <p className="xsmall muted">{doneCount} {doneCount === 1 ? 'set' : 'sets'} done</p>
      </section>

      {workout.exercises.length === 0 && <p className="muted">Add your first exercise to begin.</p>}

      <div ref={reorder.listRef} className={`reorder-list${reorder.dragging !== null ? ' reordering' : ''}`} style={{ gap: 'var(--space-4)' }}>
      {workout.exercises.map((ex, ei) => {
        const info = exercises.get(ex.exerciseId);
        const inSuperset = ex.supersetGroup !== undefined && (workout.exercises[ei - 1]?.supersetGroup === ex.supersetGroup || workout.exercises[ei + 1]?.supersetGroup === ex.supersetGroup);
        const name = info?.name ?? 'Unknown exercise';
        const target = repsText(ex.repsMin, ex.repsMax);
        const kind = info?.kind ?? 'weight';
        const previous = previousSets(ex.exerciseId, history);
        const ghost = ghostScore(ex.sets, previous, kind);
        return (
          <section key={`${ex.exerciseId}-${ei}`} data-reorder-item className={`ex-card stack${inSuperset ? ' superset' : ''}${reorder.dragging === ei ? ' dragging' : ''}`} aria-label={name}>
            <div className="ex-head" {...reorder.holdProps(ei)}>
              <button className="drag-handle" {...reorder.handleProps(ei, name)}><GripIcon width={20} height={20} /></button>
              <ExerciseThumb exercise={info} size={80} />
              <h3 className="ex-name">
                <Link to={`/train/exercises/${ex.exerciseId}`}>{name}</Link>
              </h3>
              {inSuperset && <span className="tag tag-info">Superset</span>}
              <button type="button" className="btn btn-soft btn-sm swap-btn" aria-label={`Swap ${name}`} onClick={() => setSwapIndex(ei)}>⇄ Swap</button>
              <button type="button" className="icon-btn" aria-label={`Options for ${name}`} onClick={() => setExMenu(ei)}>⋮</button>
            </div>
            <ExerciseChips name={name} restSec={ex.restSec} notes={ex.notes} onRest={(r) => void patchExercise(ei, { restSec: r })} onNotes={(n) => void patchExercise(ei, { notes: n })} />
            {target && <p className="xsmall muted">Target {target} reps</p>}
            {(info?.kind ?? 'weight') === 'weight' && !hidden.includes(ex.exerciseId) && !ex.sets.some((st) => st.type === 'normal' && st.done) && (
              <NextWeightHint
                suggestion={nextWeightSuggestion(ex.exerciseId, history, incrementKg(units))}
                sets={ex.sets}
                units={units}
                name={name}
                onUse={(kg) => void patchExercise(ei, (cur) => ({ sets: cur.sets.map((st) => (st.type === 'normal' && !st.done ? { ...st, weightKg: kg } : st)) }))}
                onDismiss={() => setHidden((h) => [...h, ex.exerciseId])}
              />
            )}
            <SetList
              kind={info?.kind ?? 'weight'}
              units={units}
              name={name}
              sets={ex.sets.map((st) => ({ ...st, repsMax: ex.repsMax }))}
              previous={previous}
              prs={prFlags[ei] ?? []}
              onChange={(si, patch) => void patchSet(ei, si, patch)}
              onSetMenu={(si) => setSetMenu({ ei, si })}
              onToggle={(si) => toggleDone(ei, si)}
            />
            {ghost.compared > 0 && (
              <p className={`xsmall ghost-summary${ghost.beat ? ' beat' : ''}`} role="status">
                {ghost.beat ? `▲ Beat last time on ${ghost.beat} of ${ghost.compared} ${ghost.compared === 1 ? 'set' : 'sets'}` : `Matched or under last time on ${ghost.compared} ${ghost.compared === 1 ? 'set' : 'sets'} so far`}
              </p>
            )}
            <button
              type="button"
              className="btn btn-soft btn-block"
              onClick={() =>
                void patchExercise(ei, (cur) => {
                  const last = cur.sets[cur.sets.length - 1];
                  return { sets: [...cur.sets, { type: last?.type ?? 'normal', weightKg: last?.weightKg, reps: last?.reps, durationSec: last?.durationSec, distanceM: last?.distanceM, done: false }] };
                })
              }
            >
              + Add set
            </button>
          </section>
        );
      })}
      </div>

      <button type="button" className="btn btn-ghost" onClick={() => setPicking(true)}>+ Add exercises</button>

      <div className="field">
        <label htmlFor="w-notes">Workout notes</label>
        <textarea id="w-notes" className="input" value={workout.notes} onChange={(e) => void updateWorkout(id, { notes: e.target.value })} />
      </div>

      <button type="button" className="btn btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirm('discard')}>Discard workout</button>

      <div aria-live="polite" className="visually-hidden">{announce}</div>

      <div className="w-dock">
        <div className="w-dock-inner">
          <button type="button" className="w-dock-side" onClick={() => setPicking(true)} aria-label="Add exercises">
            <PlusIcon />
          </button>
          {restLeft !== null && restLeft > 0 ? (
            <div className="w-dock-main resting" role="timer" aria-label="Rest timer">
              <button type="button" className="w-dock-mini" onClick={() => adjustRest(-15)} aria-label="15 seconds less rest">−15</button>
              <span className="rest-time">{formatDuration(restLeft * 1000)}</span>
              <button type="button" className="w-dock-mini" onClick={() => adjustRest(15)} aria-label="15 seconds more rest">+15</button>
              <button type="button" className="w-dock-mini" onClick={() => void updateWorkout(id, { restEndsAt: undefined, restTotalSec: undefined })}>Skip</button>
            </div>
          ) : nextEi >= 0 ? (
            <button type="button" className="w-dock-main" onClick={() => toggleDone(nextEi, nextSi)} aria-label={`Log next set: ${nextName} set ${nextSi + 1}`}>
              <span className="w-dock-play" aria-hidden="true">▶</span>
              <span className="w-dock-label">Log set<small>{nextName}</small></span>
            </button>
          ) : (
            <div className="w-dock-main resting"><span className="w-dock-label">All sets done</span></div>
          )}
          <button type="button" className="w-dock-side" onClick={() => void tryFinish()} aria-label="Finish">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.8 2.8L16.5 9.5" /></svg>
          </button>
        </div>
      </div>

      <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={(ids) => void addExercises(ids)} />
      <ExercisePicker
        open={swapIndex !== null}
        title={swapTarget ? `Swap ${swapTarget.name}` : 'Swap exercise'}
        multiple={false}
        suggested={swapTarget ? substitutes(swapTarget, all, available) : undefined}
        hint={swapIndex !== null ? swapHint(workout.exercises[swapIndex]?.sets.length ?? 0) : undefined}
        onClose={() => setSwapIndex(null)}
        onPick={([newId]) => {
          if (swapIndex !== null && newId) void swap(swapIndex, newId);
        }}
      />

      <Sheet open={exMenu !== null} title={menuEx ? (exercises.get(menuEx.exerciseId)?.name ?? 'Exercise') : 'Exercise'} onClose={() => setExMenu(null)}>
        {menuEx && exMenu !== null && (
          <>
            <button type="button" className="btn btn-ghost btn-block" onClick={() => { setSwapIndex(exMenu); setExMenu(null); }}>Swap exercise</button>
            <button type="button" className="btn btn-danger btn-block" onClick={() => { void edit((exs) => exs.filter((_, i) => i !== exMenu)); setExMenu(null); }}>Remove exercise</button>
          </>
        )}
      </Sheet>

      <Sheet open={setMenu !== null} title="Set options" onClose={() => setSetMenu(null)}>
        {menuSet && setMenu && (
          <>
            <div className="segmented" role="group" aria-label="Set type">
              {(['normal', 'warmup', 'drop'] as SetType[]).map((t) => (
                <button key={t} type="button" aria-pressed={menuSet.type === t} onClick={() => void patchSet(setMenu.ei, setMenu.si, { type: t })}>{SET_TYPE_LABEL[t]}</button>
              ))}
            </div>
            {exercises.get(workout.exercises[setMenu.ei]?.exerciseId ?? '')?.kind === 'weight' && (
              <button type="button" className="btn btn-ghost btn-block" onClick={() => { setPlates(setMenu); setSetMenu(null); }}>Plate calculator</button>
            )}
            <label className="field">
              <span>Effort (RPE, optional)</span>
              <select className="input" value={menuSet.rpe ?? ''} onChange={(e) => void patchSet(setMenu.ei, setMenu.si, { rpe: e.target.value ? Number(e.target.value) : undefined })}>
                <option value="">Not recorded</option>
                {[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((r) => <option key={r} value={r}>{r} · {10 - r === 0 ? 'nothing left' : `about ${10 - r} reps left`}</option>)}
              </select>
            </label>
            <button
              type="button"
              className="btn btn-danger btn-block"
              onClick={() => {
                const { ei, si } = setMenu;
                void patchExercise(ei, (ex) => ({ sets: ex.sets.filter((_, j) => j !== si) }));
                setSetMenu(null);
              }}
            >
              Delete set
            </button>
          </>
        )}
      </Sheet>

      <PlateCalculator
        open={plates !== null}
        units={units}
        initialKg={plates ? workout.exercises[plates.ei]?.sets[plates.si]?.weightKg : undefined}
        onClose={() => setPlates(null)}
        onUse={plates ? (kg) => void patchSet(plates.ei, plates.si, { weightKg: kg }) : undefined}
      />

      <Sheet open={confirm === 'finish'} title="Finish workout?" onClose={() => setConfirm(null)}>
        {doneCount === 0 ? (
          <p>No sets are ticked yet, so there is nothing to save. Tick sets as you do them, or discard this workout.</p>
        ) : (
          <p>{unticked} set{unticked === 1 ? ' is' : 's are'} not ticked and won't be saved.</p>
        )}
        {doneCount > 0 && <button type="button" className="btn btn-block" onClick={() => void finish()}>Finish and save</button>}
        <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirm(null)}>Keep going</button>
      </Sheet>

      <Sheet open={confirm === 'discard'} title="Discard this workout?" onClose={() => setConfirm(null)}>
        <p>Everything logged in this workout will be deleted. This can't be undone.</p>
        <button type="button" className="btn btn-danger btn-block" onClick={async () => { void syncRestAlarm(null); await discardWorkout(id); navigate('/train', { replace: true }); }}>Discard workout</button>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirm(null)}>Keep going</button>
      </Sheet>
    </div>
  );
}

/** Next-weight suggestion from last session. A suggestion only: nothing changes until "Use" is tapped. */
function NextWeightHint({ suggestion, sets, units, name, onUse, onDismiss }: {
  suggestion: ReturnType<typeof nextWeightSuggestion>;
  sets: LoggedSet[];
  units: UnitSystem;
  name: string;
  onUse: (kg: number) => void;
  onDismiss: () => void;
}) {
  if (!suggestion || !suggestion.last.weightKg) return null;
  const pending = sets.filter((st) => st.type === 'normal' && !st.done);
  if (pending.length === 0) return null;
  const inUse = pending.every((st) => Math.abs((st.weightKg ?? 0) - suggestion.toKg) < 0.01);
  const to = formatLoad(suggestion.toKg, units);
  const advice =
    suggestion.kind === 'increase'
      ? `You hit ${suggestion.repsMax} reps on every working set. Try ${to}.`
      : suggestion.repsMax
        ? `Stay at ${to} and aim for ${suggestion.repsMax} reps on every working set.`
        : `Repeat ${to}, or add a rep.`;
  return (
    <div className="next-hint" role="note" aria-label={`Suggestion for ${name}`}>
      <div className="spacer">
        <div className="small">
          <span className="muted">Last time {formatSet(suggestion.last, 'weight', units)}.</span> {advice}
        </div>
        <div className="xsmall muted">A suggestion from your last session. Skip it if form slipped or the last reps were a grind.</div>
      </div>
      <div className="next-hint-actions">
        {inUse ? (
          <span className="xsmall" style={{ color: 'var(--accent)' }}>Using {to}</span>
        ) : (
          <button type="button" className="btn btn-soft" onClick={() => onUse(suggestion.toKg)}>Use {to}</button>
        )}
        <button type="button" className="icon-btn" aria-label={`Hide suggestion for ${name}`} onClick={onDismiss}>×</button>
      </div>
    </div>
  );
}

/** What a swap keeps, shown at the top of the swap sheet. */
function swapHint(setCount: number): string {
  return `Keeps your ${setCount} ${setCount === 1 ? 'set' : 'sets'} and their types. Weights and reps fill in from the last time you did the new exercise.`;
}
