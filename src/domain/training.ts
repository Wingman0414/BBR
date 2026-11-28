import type { ExerciseKind } from './exercises';

export type SetType = 'warmup' | 'normal' | 'drop';

export interface PlannedSet {
  type: SetType;
  repsMin?: number;
  repsMax?: number;
  weightKg?: number;
  durationSec?: number;
  distanceM?: number;
}

export interface RoutineExercise {
  exerciseId: string;
  restSec: number;
  /** Exercises sharing a group number are a superset. */
  supersetGroup?: number;
  notes?: string;
  sets: PlannedSet[];
}

export interface LoggedSet {
  type: SetType;
  weightKg?: number;
  reps?: number;
  durationSec?: number;
  distanceM?: number;
  rpe?: number;
  done: boolean;
  doneAt?: number;
}

export interface WorkoutExercise {
  exerciseId: string;
  restSec: number;
  supersetGroup?: number;
  notes?: string;
  /** Planned rep range carried from the routine, for progression. */
  repsMin?: number;
  repsMax?: number;
  /** Working sets the routine planned, so skipped sets block a progression suggestion. */
  plannedWorkingSets?: number;
  sets: LoggedSet[];
}

export interface WorkoutLike {
  startedAt: number;
  finishedAt?: number;
  exercises: WorkoutExercise[];
}

/** Estimated one-rep max (Epley). Only meaningful for 1 to 12 reps. */
export function e1rm(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

const counts = (s: LoggedSet) => s.done && s.type !== 'warmup';

export function workoutVolumeKg(w: WorkoutLike): number {
  return w.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter(counts).reduce((a, s) => a + (s.weightKg ?? 0) * (s.reps ?? 0), 0),
    0,
  );
}

export function completedSetCount(w: WorkoutLike): number {
  return w.exercises.reduce((n, ex) => n + ex.sets.filter(counts).length, 0);
}

export interface ExerciseBest {
  e1rm: number;
  weightKg: number;
  reps: number;
  durationSec: number;
  distanceM: number;
}

/** Best performance for one exercise across finished workouts. */
export function bestFor(exerciseId: string, workouts: WorkoutLike[]): ExerciseBest {
  const best: ExerciseBest = { e1rm: 0, weightKg: 0, reps: 0, durationSec: 0, distanceM: 0 };
  for (const w of workouts) {
    for (const ex of w.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const s of ex.sets.filter(counts)) {
        const est = s.reps && s.reps <= 12 ? e1rm(s.weightKg ?? 0, s.reps) : 0;
        best.e1rm = Math.max(best.e1rm, est);
        best.weightKg = Math.max(best.weightKg, s.weightKg ?? 0);
        best.reps = Math.max(best.reps, s.reps ?? 0);
        best.durationSec = Math.max(best.durationSec, s.durationSec ?? 0);
        best.distanceM = Math.max(best.distanceM, s.distanceM ?? 0);
      }
    }
  }
  return best;
}

export interface PersonalRecord {
  exerciseId: string;
  kind: 'Estimated 1RM' | 'Heaviest weight' | 'Most reps' | 'Longest time' | 'Longest distance';
  value: number;
  previous: number;
}

/** Records set in `workout` compared with all earlier workouts. First-ever sessions are not counted as records. */
export function newRecords(workout: WorkoutLike, earlier: WorkoutLike[], kinds: Record<string, ExerciseKind>): PersonalRecord[] {
  const records: PersonalRecord[] = [];
  const seen = new Set<string>();
  for (const ex of workout.exercises) {
    if (seen.has(ex.exerciseId)) continue;
    seen.add(ex.exerciseId);
    const before = bestFor(ex.exerciseId, earlier);
    const hasHistory = before.e1rm > 0 || before.reps > 0 || before.durationSec > 0 || before.weightKg > 0 || before.distanceM > 0;
    if (!hasHistory) continue;
    const now = bestFor(ex.exerciseId, [workout]);
    const kind = kinds[ex.exerciseId] ?? 'weight';
    const push = (k: PersonalRecord['kind'], value: number, previous: number) => {
      if (value > previous + 1e-9) records.push({ exerciseId: ex.exerciseId, kind: k, value, previous });
    };
    if (kind === 'weight') {
      push('Estimated 1RM', now.e1rm, before.e1rm);
      push('Heaviest weight', now.weightKg, before.weightKg);
    } else if (kind === 'reps') {
      push('Most reps', now.reps, before.reps);
    } else if (kind === 'distance') {
      push('Longest distance', now.distanceM, before.distanceM);
    } else {
      push('Longest time', now.durationSec, before.durationSec);
    }
  }
  return records;
}

/** The sets done for an exercise in the most recent finished workout that included it. */
export function previousSets(exerciseId: string, finishedNewestFirst: WorkoutLike[]): LoggedSet[] {
  for (const w of finishedNewestFirst) {
    const ex = w.exercises.find((x) => x.exerciseId === exerciseId);
    const done = ex?.sets.filter((s) => s.done);
    if (done && done.length) return done;
  }
  return [];
}

export interface Suggestion {
  exerciseId: string;
  fromKg: number;
  toKg: number;
}

/**
 * Double progression: when every working set reached the top of its rep range,
 * suggest a small weight increase next time. Suggestions only; the user decides.
 */
export function progressionSuggestions(workout: WorkoutLike, incrementKg: number): Suggestion[] {
  const out: Suggestion[] = [];
  for (const ex of workout.exercises) {
    if (!ex.repsMax) continue;
    const working = ex.sets.filter((s) => s.type === 'normal');
    if (working.length === 0 || working.length < (ex.plannedWorkingSets ?? 0) || working.some((s) => !s.done || (s.reps ?? 0) < ex.repsMax! || !s.weightKg)) continue;
    const top = Math.max(...working.map((s) => s.weightKg ?? 0));
    out.push({ exerciseId: ex.exerciseId, fromKg: top, toKg: Math.round((top + incrementKg) * 100) / 100 });
  }
  return out;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

/** Build the logger's starting sets from a routine, pre-filled from the last session where possible. */
export function setsFromPlan(plan: PlannedSet[], previous: LoggedSet[]): LoggedSet[] {
  return plan.map((p, i) => {
    const prev = previous[i];
    return {
      type: p.type,
      weightKg: p.weightKg ?? prev?.weightKg,
      reps: prev?.reps ?? p.repsMax ?? p.repsMin,
      durationSec: p.durationSec ?? prev?.durationSec,
      distanceM: p.distanceM ?? prev?.distanceM,
      done: false,
    };
  });
}
