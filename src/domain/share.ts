/**
 * What a shared workout contains (BBR Connect). Built from a finished workout when you tap Share,
 * and stored as a copy. Only training facts go in: never notes, effort, body weight, food or check-ins.
 */
import type { ExerciseKind } from './exercises';
import { completedSetCount, workoutVolumeKg, type PersonalRecord, type SetType, type WorkoutLike } from './training';

export interface SharedSet {
  type: SetType;
  weightKg?: number;
  reps?: number;
  durationSec?: number;
  distanceM?: number;
}
export interface SharedExercise {
  name: string;
  kind: ExerciseKind;
  sets: SharedSet[];
}
export interface SharedRecord {
  exercise: string;
  kind: PersonalRecord['kind'];
  value: number;
}
export interface SharedWorkout {
  v: 1;
  name: string;
  startedAt: number;
  durationMs: number;
  volumeKg: number;
  workingSets: number;
  exercises: SharedExercise[];
  records: SharedRecord[];
}

const MAX_EXERCISES = 40;
const MAX_SETS = 30;

export function buildSharedWorkout(
  workout: WorkoutLike & { name: string },
  info: (exerciseId: string) => { name: string; kind: ExerciseKind } | undefined,
  records: PersonalRecord[],
): SharedWorkout {
  const exercises: SharedExercise[] = [];
  for (const ex of workout.exercises) {
    const sets = ex.sets
      .filter((s) => s.done)
      .slice(0, MAX_SETS)
      .map((s) => {
        const out: SharedSet = { type: s.type };
        if (s.weightKg) out.weightKg = s.weightKg;
        if (s.reps) out.reps = s.reps;
        if (s.durationSec) out.durationSec = s.durationSec;
        if (s.distanceM) out.distanceM = s.distanceM;
        return out;
      });
    if (!sets.length) continue;
    const i = info(ex.exerciseId);
    exercises.push({ name: (i?.name ?? 'Exercise').slice(0, 80), kind: i?.kind ?? 'weight', sets });
    if (exercises.length >= MAX_EXERCISES) break;
  }
  return {
    v: 1,
    name: workout.name.slice(0, 80) || 'Workout',
    startedAt: workout.startedAt,
    durationMs: Math.max(0, (workout.finishedAt ?? workout.startedAt) - workout.startedAt),
    volumeKg: Math.round(workoutVolumeKg(workout)),
    workingSets: completedSetCount(workout),
    exercises,
    records: records.map((r) => ({ exercise: (info(r.exerciseId)?.name ?? 'Exercise').slice(0, 80), kind: r.kind, value: r.value })),
  };
}

/** Reads a stored shared workout defensively: anything malformed is dropped, never shown raw. */
export function readSharedWorkout(raw: unknown): SharedWorkout | null {
  if (!raw || typeof raw !== 'object') return null;
  const w = raw as Partial<SharedWorkout>;
  if (w.v !== 1 || typeof w.name !== 'string' || typeof w.startedAt !== 'number') return null;
  const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : undefined);
  const kinds: ExerciseKind[] = ['weight', 'reps', 'time', 'distance'];
  const types: SetType[] = ['warmup', 'normal', 'drop'];
  return {
    v: 1,
    name: w.name,
    startedAt: w.startedAt,
    durationMs: num(w.durationMs) ?? 0,
    volumeKg: num(w.volumeKg) ?? 0,
    workingSets: num(w.workingSets) ?? 0,
    exercises: (Array.isArray(w.exercises) ? w.exercises : [])
      .filter((e): e is SharedExercise => !!e && typeof e.name === 'string' && Array.isArray(e.sets))
      .map((e) => ({
        name: e.name,
        kind: kinds.includes(e.kind) ? e.kind : 'weight',
        sets: e.sets.map((s) => ({
          type: types.includes(s?.type) ? s.type : 'normal',
          weightKg: num(s?.weightKg),
          reps: num(s?.reps),
          durationSec: num(s?.durationSec),
          distanceM: num(s?.distanceM),
        })),
      })),
    records: (Array.isArray(w.records) ? w.records : []).filter((r): r is SharedRecord => !!r && typeof r.exercise === 'string' && typeof r.kind === 'string' && typeof r.value === 'number'),
  };
}

/**
 * A shared weekly recap (BBR Connect). Training totals and records only. Average calories go in only
 * when the member switches them on for that post; body weight and food details never do.
 * Stored in the same `posts.workout` column with `v: 2`, so older app versions skip it instead of
 * showing it as an empty workout.
 */
export interface SharedRecap {
  v: 2;
  kind: 'recap';
  /** "Weekly recap 23–29 Nov": also what notifications and reports show. */
  name: string;
  /** Monday, YYYY-MM-DD. */
  weekStart: string;
  workouts: number;
  durationMs: number;
  volumeKg: number;
  workingSets: number;
  records: SharedRecord[];
  /** Present only when the member opted in for this post. */
  avgKcal?: number;
  foodDays?: number;
}

export const recapPostUid = (weekStart: string) => `recap-${weekStart}`;

export function buildSharedRecap(
  recap: { weekStart: string; workouts: number; durationMs: number; volumeKg: number; workingSets: number; records: PersonalRecord[]; avgKcal: number | null; foodDays: number },
  exerciseName: (exerciseId: string) => string | undefined,
  label: string,
  includeCalories: boolean,
): SharedRecap {
  const out: SharedRecap = {
    v: 2,
    kind: 'recap',
    name: `Weekly recap ${label}`.slice(0, 80),
    weekStart: recap.weekStart,
    workouts: recap.workouts,
    durationMs: Math.max(0, Math.round(recap.durationMs)),
    volumeKg: Math.round(recap.volumeKg),
    workingSets: recap.workingSets,
    records: recap.records.slice(0, 40).map((r) => ({ exercise: (exerciseName(r.exerciseId) ?? 'Exercise').slice(0, 80), kind: r.kind, value: r.value })),
  };
  if (includeCalories && recap.avgKcal !== null) {
    out.avgKcal = Math.round(recap.avgKcal);
    out.foodDays = recap.foodDays;
  }
  return out;
}

/** Reads a stored shared recap defensively. Unknown fields (anything not listed here) are never shown. */
export function readSharedRecap(raw: unknown): SharedRecap | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<SharedRecap>;
  if (r.v !== 2 || r.kind !== 'recap' || typeof r.name !== 'string' || typeof r.weekStart !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.weekStart)) return null;
  const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : undefined);
  const out: SharedRecap = {
    v: 2,
    kind: 'recap',
    name: r.name,
    weekStart: r.weekStart,
    workouts: num(r.workouts) ?? 0,
    durationMs: num(r.durationMs) ?? 0,
    volumeKg: num(r.volumeKg) ?? 0,
    workingSets: num(r.workingSets) ?? 0,
    records: (Array.isArray(r.records) ? r.records : []).filter((x): x is SharedRecord => !!x && typeof x.exercise === 'string' && typeof x.kind === 'string' && typeof x.value === 'number'),
  };
  const kcal = num(r.avgKcal);
  if (kcal !== undefined) {
    out.avgKcal = kcal;
    out.foodDays = num(r.foodDays) ?? 0;
  }
  return out;
}
