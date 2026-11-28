import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useActiveWorkout, useExercises, useFinishedWorkouts, useProfile } from '../../data/hooks';
import type { Workout } from '../../data/db';
import { discardWorkout, exerciseMap, finishWorkout, mutateWorkout, newWorkoutExercise, updateWorkout } from '../../data/training';
import { EQUIPMENT_BY_SETUP, substitutes } from '../../domain/exercises';
import { formatDuration, previousSets, type LoggedSet, type SetType, type WorkoutExercise } from '../../domain/training';
import { formatSet, fromDisplay, toDisplay, unitLabel } from '../../domain/weights';
import { NumberInput } from '../../components/NumberInput';
import { Sheet } from '../../components/Sheet';
import { ExercisePicker } from './ExercisePicker';
import { SET_TYPE_LABEL } from './RoutineEditor';
import './train.css';

const REST_OPTIONS = [30, 45, 60, 90, 120, 150, 180, 240, 300];

/** Short beep and buzz when rest ends. Both are best-effort: browsers may block sound until the page is tapped. */
function restDoneSignal() {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    /* not supported */
  }
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.15;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
    osc.onended = () => void ctx.close();
  } catch {
    /* not supported */
  }
}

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

function setNumber(sets: LoggedSet[], i: number): string {
  const s = sets[i]!;
  if (s.type === 'warmup') return 'W';
  if (s.type === 'drop') return 'D';
  return String(sets.slice(0, i + 1).filter((x) => x.type === 'normal').length);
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
    if (restLeft <= 0 && signalled.current !== workout.restEndsAt) {
      signalled.current = workout.restEndsAt;
      setAnnounce('Rest done');
      restDoneSignal();
      void updateWorkout(id, { restEndsAt: undefined, restTotalSec: undefined });
    }
  }, [restLeft, workout.restEndsAt, id]);

  type Exs = WorkoutExercise[];
  const edit = (fn: (exs: Exs) => Exs, extra: Partial<Workout> = {}) => mutateWorkout(id, (w) => ({ exercises: fn(w.exercises), ...extra }));
  const patchSet = (ei: number, si: number, patch: Partial<LoggedSet>, extra?: Partial<Workout>) =>
    edit((exs) => exs.map((ex, i) => (i === ei ? { ...ex, sets: ex.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) } : ex)), extra);
  const patchExercise = (ei: number, patch: Partial<WorkoutExercise> | ((ex: WorkoutExercise) => Partial<WorkoutExercise>)) =>
    edit((exs) => exs.map((ex, i) => (i === ei ? { ...ex, ...(typeof patch === 'function' ? patch(ex) : patch) } : ex)));

  const toggleDone = (ei: number, si: number) => {
    const ex = workout.exercises[ei]!;
    const s = ex.sets[si]!;
    if (s.done) {
      void patchSet(ei, si, { done: false, doneAt: undefined });
      return;
    }
    // In a superset, rest starts after the last exercise of the round.
    const next = workout.exercises[ei + 1];
    const midSuperset = ex.supersetGroup !== undefined && next?.supersetGroup === ex.supersetGroup;
    const rest = midSuperset ? {} : { restEndsAt: Date.now() + ex.restSec * 1000, restTotalSec: ex.restSec };
    void patchSet(ei, si, { done: true, doneAt: Date.now() }, rest);
  };

  const adjustRest = (delta: number) => {
    if (!workout.restEndsAt) return;
    const endsAt = Math.max(Date.now(), workout.restEndsAt + delta * 1000);
    void updateWorkout(id, { restEndsAt: endsAt, restTotalSec: Math.max(1, (workout.restTotalSec ?? 0) + delta) });
  };

  const addExercises = async (ids: string[]) => {
    const added = await Promise.all(ids.map((eid) => newWorkoutExercise(eid, exercises.get(eid)?.kind === 'time' ? 60 : 120)));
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
  const finish = async () => {
    await finishWorkout(id);
    navigate(`/train/history/${id}`, { replace: true, state: { justFinished: true } });
  };

  const swapTarget = swapIndex !== null ? exercises.get(workout.exercises[swapIndex]?.exerciseId ?? '') : undefined;
  const available = EQUIPMENT_BY_SETUP[profile?.equipment ?? 'commercial'];
  const menuEx = exMenu !== null ? workout.exercises[exMenu] : undefined;
  const menuSet = setMenu ? workout.exercises[setMenu.ei]?.sets[setMenu.si] : undefined;

  return (
    <div className="logger">
      <div className="logger-head">
        <div className="spacer">
          <input
            className="input"
            aria-label="Workout name"
            value={workout.name}
            onChange={(e) => void updateWorkout(id, { name: e.target.value })}
            style={{ fontWeight: 600, fontSize: '1.125rem', border: 0, background: 'transparent', paddingLeft: 0 }}
          />
          <span className="small muted tabular" aria-label={`Elapsed ${formatDuration(now - workout.startedAt)}`}>
            {formatDuration(now - workout.startedAt)} · {doneCount} sets done
          </span>
        </div>
        <button type="button" className="btn" onClick={() => (unticked > 0 || doneCount === 0 ? setConfirm('finish') : void finish())}>Finish</button>
      </div>

      {workout.exercises.length === 0 && <p className="muted">Add your first exercise to begin.</p>}

      {workout.exercises.map((ex, ei) => {
        const info = exercises.get(ex.exerciseId);
        const kind = info?.kind ?? 'weight';
        const prev = previousSets(ex.exerciseId, history);
        const inSuperset = ex.supersetGroup !== undefined && (workout.exercises[ei - 1]?.supersetGroup === ex.supersetGroup || workout.exercises[ei + 1]?.supersetGroup === ex.supersetGroup);
        const name = info?.name ?? 'Unknown exercise';
        return (
          <section key={`${ex.exerciseId}-${ei}`} className={`ex-card stack${inSuperset ? ' superset' : ''}`} aria-label={name}>
            <div className="row">
              <div className="spacer">
                <h3>
                  <Link to={`/train/exercises/${ex.exerciseId}`} style={{ color: 'inherit' }}>{name}</Link>
                </h3>
                <span className="xsmall muted">
                  {inSuperset ? 'Superset · ' : ''}Rest {formatDuration(ex.restSec * 1000)}
                  {ex.repsMin || ex.repsMax ? ` · target ${ex.repsMin ?? ''}${ex.repsMin && ex.repsMax && ex.repsMin !== ex.repsMax ? `–${ex.repsMax}` : ex.repsMin ? '' : ex.repsMax} reps` : ''}
                </span>
              </div>
              <button type="button" className="icon-btn" aria-label={`Options for ${name}`} onClick={() => setExMenu(ei)}>⋯</button>
            </div>
            {ex.notes && <p className="small muted">{ex.notes}</p>}
            <table className="sets">
              <thead>
                <tr>
                  <th scope="col">Set</th>
                  <th scope="col">Previous</th>
                  {kind === 'weight' && <th scope="col">{unitLabel(units)}</th>}
                  {kind === 'time' ? <th scope="col">Seconds</th> : <th scope="col">Reps</th>}
                  <th scope="col"><span className="visually-hidden">Done</span></th>
                </tr>
              </thead>
              <tbody>
                {ex.sets.map((s, si) => {
                  const p = prev[si];
                  const label = setNumber(ex.sets, si);
                  const prevText = p ? formatSet(p, kind, units) : '—';
                  return (
                    <tr key={si} className={s.done ? 'done' : undefined}>
                      <td>
                        <button type="button" className={`set-label ${s.type}`} onClick={() => setSetMenu({ ei, si })} aria-label={`Set ${label}, ${SET_TYPE_LABEL[s.type]}${s.rpe ? `, RPE ${s.rpe}` : ''}. Options`}>
                          {label}
                        </button>
                      </td>
                      <td className="prev">{prevText}</td>
                      {kind === 'weight' && (
                        <td>
                          <NumberInput className="cell-input" aria-label={`${name} set ${label} weight in ${unitLabel(units)}`} value={toDisplay(s.weightKg, units)} onValue={(v) => void patchSet(ei, si, { weightKg: fromDisplay(v, units) })} />
                        </td>
                      )}
                      <td>
                        {kind === 'time' ? (
                          <NumberInput className="cell-input" aria-label={`${name} set ${label} seconds`} value={s.durationSec} decimals={0} onValue={(v) => void patchSet(ei, si, { durationSec: v })} />
                        ) : (
                          <NumberInput className="cell-input" aria-label={`${name} set ${label} reps`} value={s.reps} decimals={0} onValue={(v) => void patchSet(ei, si, { reps: v })} />
                        )}
                      </td>
                      <td>
                        <button type="button" className="check" aria-pressed={s.done} aria-label={`Mark ${name} set ${label} ${s.done ? 'not done' : 'done'}`} onClick={() => toggleDone(ei, si)}>
                          ✓
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() =>
                void patchExercise(ei, (cur) => {
                  const last = cur.sets[cur.sets.length - 1];
                  return { sets: [...cur.sets, { type: last?.type ?? 'normal', weightKg: last?.weightKg, reps: last?.reps, durationSec: last?.durationSec, done: false }] };
                })
              }
            >
              + Add set
            </button>
          </section>
        );
      })}

      <button type="button" className="btn btn-ghost" onClick={() => setPicking(true)}>+ Add exercises</button>

      <div className="field">
        <label htmlFor="w-notes">Workout notes</label>
        <textarea id="w-notes" className="input" value={workout.notes} onChange={(e) => void updateWorkout(id, { notes: e.target.value })} />
      </div>

      <button type="button" className="btn btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirm('discard')}>Discard workout</button>

      <div aria-live="polite" className="visually-hidden">{announce}</div>

      {restLeft !== null && restLeft > 0 && (
        <div className="rest-bar">
          <div className="rest-inner" role="timer" aria-label="Rest timer">
            <button type="button" className="rest-btn" onClick={() => adjustRest(-15)} aria-label="15 seconds less rest">−15</button>
            <span className="rest-time" style={{ textAlign: 'center' }}>{formatDuration(restLeft * 1000)}</span>
            <button type="button" className="rest-btn" onClick={() => adjustRest(15)} aria-label="15 seconds more rest">+15</button>
            <button type="button" className="rest-btn" onClick={() => void updateWorkout(id, { restEndsAt: undefined, restTotalSec: undefined })}>Skip</button>
          </div>
        </div>
      )}

      <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={(ids) => void addExercises(ids)} />
      <ExercisePicker
        open={swapIndex !== null}
        title={swapTarget ? `Swap ${swapTarget.name}` : 'Swap exercise'}
        multiple={false}
        suggested={swapTarget ? substitutes(swapTarget, all, available) : undefined}
        onClose={() => setSwapIndex(null)}
        onPick={([newId]) => {
          if (swapIndex !== null && newId) void swap(swapIndex, newId);
        }}
      />

      <Sheet open={exMenu !== null} title={menuEx ? (exercises.get(menuEx.exerciseId)?.name ?? 'Exercise') : 'Exercise'} onClose={() => setExMenu(null)}>
        {menuEx && exMenu !== null && (
          <>
            <label className="field">
              <span>Rest between sets</span>
              <select className="input" value={menuEx.restSec} onChange={(e) => void patchExercise(exMenu, { restSec: Number(e.target.value) })}>
                {REST_OPTIONS.map((r) => <option key={r} value={r}>{formatDuration(r * 1000)}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Notes for this exercise</span>
              <input className="input" value={menuEx.notes ?? ''} onChange={(e) => void patchExercise(exMenu, { notes: e.target.value })} />
            </label>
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
        <button type="button" className="btn btn-danger btn-block" onClick={async () => { await discardWorkout(id); navigate('/train', { replace: true }); }}>Discard workout</button>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirm(null)}>Keep going</button>
      </Sheet>
    </div>
  );
}
