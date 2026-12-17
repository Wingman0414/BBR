import { db, type CustomExercise, type Routine, type Workout } from './db';
import { localDay } from '../domain/dates';
import { EXERCISES, type Exercise } from '../domain/exercises';
import { previousSets, setsFromPlan, type LoggedSet, type RoutineExercise, type WorkoutExercise } from '../domain/training';

export async function allExercises(): Promise<Exercise[]> {
  const custom = await db.customExercises.toArray();
  return [...EXERCISES, ...custom];
}

export function exerciseMap(list: Exercise[]): Map<string, Exercise> {
  return new Map(list.map((x) => [x.id, x]));
}

export async function saveCustomExercise(ex: Omit<CustomExercise, 'id' | 'custom'> & { id?: string }): Promise<string> {
  const id = ex.id ?? `custom-${crypto.randomUUID()}`;
  await db.customExercises.put({ ...ex, id, custom: true });
  return id;
}

export async function saveRoutine(r: Omit<Routine, 'id' | 'createdAt' | 'updatedAt'> & { id?: number }): Promise<number> {
  const now = Date.now();
  if (r.id) {
    const existing = await db.routines.get(r.id);
    // Editing a routine keeps the days it is planned on unless new ones are given.
    await db.routines.put({ ...r, id: r.id, days: r.days ?? existing?.days, createdAt: existing?.createdAt ?? now, updatedAt: now });
    return r.id;
  }
  return (await db.routines.add({ ...r, createdAt: now, updatedAt: now })) as number;
}

/** Plan a routine on a weekday (0 = Monday), or make it a rest day with null. One routine per day. */
export async function setWeekdayRoutine(weekday: number, routineId: number | null): Promise<void> {
  await db.transaction('rw', db.routines, async () => {
    const now = Date.now();
    for (const r of await db.routines.toArray()) {
      const had = r.days?.includes(weekday) ?? false;
      const want = r.id === routineId;
      if (had === want) continue;
      const days = want ? [...(r.days ?? []), weekday].sort() : (r.days ?? []).filter((d) => d !== weekday);
      await db.routines.update(r.id!, { days, updatedAt: now });
    }
  });
}

/** Clear the whole weekly plan, going back to the rotation. */
export async function clearWeekPlan(): Promise<void> {
  await db.transaction('rw', db.routines, async () => {
    const now = Date.now();
    for (const r of await db.routines.toArray()) if (r.days?.length) await db.routines.update(r.id!, { days: [], updatedAt: now });
  });
}

export async function deleteRoutine(id: number): Promise<void> {
  await db.routines.delete(id);
}

export async function finishedWorkoutsNewestFirst(): Promise<Workout[]> {
  return (await db.workouts.where('status').equals('done').toArray()).sort((a, b) => b.startedAt - a.startedAt);
}

export async function getActiveWorkout(): Promise<Workout | undefined> {
  return db.workouts.where('status').equals('active').first();
}

function exerciseFromRoutine(re: RoutineExercise, history: Workout[]): WorkoutExercise {
  const working = re.sets.filter((s) => s.type === 'normal');
  return {
    exerciseId: re.exerciseId,
    restSec: re.restSec,
    supersetGroup: re.supersetGroup,
    notes: re.notes,
    repsMin: working[0]?.repsMin,
    repsMax: working[0]?.repsMax,
    plannedWorkingSets: working.length,
    sets: setsFromPlan(re.sets, previousSets(re.exerciseId, history)),
  };
}

/** Starts a workout, or returns the one already running so there is never more than one. */
export async function startWorkout(routine?: Routine): Promise<number> {
  const active = await getActiveWorkout();
  if (active?.id) return active.id;
  const history = await finishedWorkoutsNewestFirst();
  const now = Date.now();
  return (await db.workouts.add({
    name: routine?.name ?? 'Workout',
    routineId: routine?.id,
    status: 'active',
    startedAt: now,
    day: localDay(new Date(now)),
    exercises: routine ? routine.exercises.map((re) => exerciseFromRoutine(re, history)) : [],
    notes: '',
  })) as number;
}

export async function newWorkoutExercise(exerciseId: string, restSec = 120): Promise<WorkoutExercise> {
  const prev = previousSets(exerciseId, await finishedWorkoutsNewestFirst());
  const sets: LoggedSet[] = (prev.length ? prev : [{ type: 'normal' as const, done: false }, { type: 'normal' as const, done: false }, { type: 'normal' as const, done: false }]).map((s) => ({
    type: s.type,
    weightKg: s.weightKg,
    reps: s.reps,
    durationSec: s.durationSec,
    distanceM: s.distanceM,
    done: false,
  }));
  return { exerciseId, restSec, sets };
}

/** Saves the whole workout after every change, so a reload or lost signal never loses a set. */
export async function updateWorkout(id: number, patch: Partial<Workout>): Promise<void> {
  await db.workouts.update(id, patch);
}

/**
 * Applies a change to the latest stored copy inside a transaction, so quick edits
 * (type reps, then tick) never overwrite each other with a stale copy.
 */
export async function mutateWorkout(id: number, fn: (w: Workout) => Partial<Workout>): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(id);
    if (w) await db.workouts.update(id, fn(w));
  });
}

export async function finishWorkout(id: number): Promise<void> {
  const w = await db.workouts.get(id);
  if (!w) return;
  // Unticked sets are dropped; exercises with nothing done are removed.
  const exercises = w.exercises
    .map((ex) => ({ ...ex, sets: ex.sets.filter((s) => s.done) }))
    .filter((ex) => ex.sets.length > 0);
  await db.workouts.update(id, { status: 'done', finishedAt: Date.now(), exercises, restEndsAt: undefined, restTotalSec: undefined });
  await keepRestTimes(w);
}

/**
 * v0.9m: a rest time changed during a workout is kept in its routine, so the next session starts with it.
 * Exercises are matched by exercise and order, so a routine with the same exercise twice keeps each one's own.
 */
async function keepRestTimes(w: Workout): Promise<void> {
  if (!w.routineId) return;
  const routine = await db.routines.get(w.routineId);
  if (!routine) return;
  const used = new Set<number>();
  let changed = false;
  const exercises = routine.exercises.map((re) => {
    const i = w.exercises.findIndex((we, j) => !used.has(j) && we.exerciseId === re.exerciseId);
    if (i < 0) return re;
    used.add(i);
    const rest = w.exercises[i]!.restSec;
    if (rest === re.restSec) return re;
    changed = true;
    return { ...re, restSec: rest };
  });
  if (changed) await db.routines.update(routine.id!, { exercises, updatedAt: Date.now() });
}

export async function discardWorkout(id: number): Promise<void> {
  await db.workouts.delete(id);
}

export async function deleteWorkout(id: number): Promise<void> {
  await db.workouts.delete(id);
}
