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

export interface ExerciseSessionPoint {
  /** Workout start time. */
  at: number;
  workoutId?: number;
  /** Best estimated 1RM in the session (sets of 12 reps or fewer); 0 when none qualify. */
  e1rm: number;
  /** Heaviest working set, with the reps done at that weight (most reps if tied). */
  bestSet: { weightKg: number; reps: number };
  /** Sum of weight × reps over working sets. */
  volumeKg: number;
  mostReps: number;
  totalReps: number;
  longestSec: number;
  longestM: number;
}

/**
 * One point per finished session that included the exercise, oldest first.
 * Warm-ups and unticked sets never count. Sessions with no counted sets are left out.
 */
export function exerciseHistory(exerciseId: string, workouts: (WorkoutLike & { id?: number })[]): ExerciseSessionPoint[] {
  const out: ExerciseSessionPoint[] = [];
  for (const w of workouts) {
    const sets = w.exercises.filter((ex) => ex.exerciseId === exerciseId).flatMap((ex) => ex.sets.filter(counts));
    if (sets.length === 0) continue;
    const p: ExerciseSessionPoint = { at: w.startedAt, workoutId: w.id, e1rm: 0, bestSet: { weightKg: 0, reps: 0 }, volumeKg: 0, mostReps: 0, totalReps: 0, longestSec: 0, longestM: 0 };
    for (const s of sets) {
      const kg = s.weightKg ?? 0;
      const reps = s.reps ?? 0;
      if (reps > 0 && reps <= 12) p.e1rm = Math.max(p.e1rm, e1rm(kg, reps));
      if (kg > p.bestSet.weightKg || (kg === p.bestSet.weightKg && reps > p.bestSet.reps)) p.bestSet = { weightKg: kg, reps };
      p.volumeKg += kg * reps;
      p.mostReps = Math.max(p.mostReps, reps);
      p.totalReps += reps;
      p.longestSec = Math.max(p.longestSec, s.durationSec ?? 0);
      p.longestM = Math.max(p.longestM, s.distanceM ?? 0);
    }
    out.push(p);
  }
  return out.sort((a, b) => a.at - b.at);
}

export interface NextWeightSuggestion {
  exerciseId: string;
  /** Heaviest working set last time. */
  last: { weightKg: number; reps: number };
  /** 'increase' when every planned working set reached the top of the rep range; otherwise 'repeat'. */
  kind: 'increase' | 'repeat';
  toKg: number;
  /** Top of the rep range last time, when the routine had one. */
  repsMax?: number;
}

/**
 * Next-weight suggestion for a weighted exercise, from the most recent finished session that included it.
 * Uses the same double-progression rule as `progressionSuggestions`. A suggestion only; the user decides.
 */
export function nextWeightSuggestion(exerciseId: string, finishedNewestFirst: WorkoutLike[], incrementKg: number): NextWeightSuggestion | undefined {
  for (const w of finishedNewestFirst) {
    const ex = w.exercises.find((x) => x.exerciseId === exerciseId);
    if (!ex) continue;
    const working = ex.sets.filter((s) => s.done && s.type === 'normal' && (s.weightKg ?? 0) > 0);
    if (working.length === 0) continue;
    const top = working.reduce((a, s) => ((s.weightKg ?? 0) > (a.weightKg ?? 0) || ((s.weightKg ?? 0) === (a.weightKg ?? 0) && (s.reps ?? 0) > (a.reps ?? 0)) ? s : a));
    const last = { weightKg: top.weightKg ?? 0, reps: top.reps ?? 0 };
    const up = progressionSuggestions({ startedAt: w.startedAt, exercises: [ex] }, incrementKg)[0];
    return up
      ? { exerciseId, last, kind: 'increase', toKg: up.toKg, repsMax: ex.repsMax }
      : { exerciseId, last, kind: 'repeat', toKg: last.weightKg, repsMax: ex.repsMax };
  }
  return undefined;
}

/**
 * Ghost mode: true when a done set beats the same set from last time.
 * Weight: more weight at the same or more reps, or more reps at the same or more weight.
 * Reps: more reps. Time: longer. Distance: farther, or the same distance in less time.
 * Warm-ups and sets of a different type never count.
 */
export function beatsLast(cur: LoggedSet, prev: LoggedSet | undefined, kind: ExerciseKind): boolean {
  if (!prev || !cur.done || cur.type === 'warmup' || cur.type !== prev.type) return false;
  const w = cur.weightKg ?? 0, pw = prev.weightKg ?? 0, r = cur.reps ?? 0, pr = prev.reps ?? 0;
  switch (kind) {
    case 'weight':
      if (pw <= 0 || pr <= 0 || w <= 0 || r <= 0) return false;
      return (w > pw && r >= pr) || (r > pr && w >= pw);
    case 'reps':
      return pr > 0 && r > pr;
    case 'time':
      return (prev.durationSec ?? 0) > 0 && (cur.durationSec ?? 0) > (prev.durationSec ?? 0);
    case 'distance': {
      const d = cur.distanceM ?? 0, pd = prev.distanceM ?? 0;
      if (pd <= 0 || d <= 0) return false;
      if (d > pd) return true;
      const t = cur.durationSec ?? 0, pt = prev.durationSec ?? 0;
      return d === pd && t > 0 && pt > 0 && t < pt;
    }
  }
}

/** How many done sets of an exercise beat last time, out of the done sets that had a last time to compare with. */
export function ghostScore(sets: LoggedSet[], previous: LoggedSet[], kind: ExerciseKind): { beat: number; compared: number } {
  let beat = 0, compared = 0;
  sets.forEach((s, i) => {
    const p = previous[i];
    if (!s.done || s.type === 'warmup' || !p || p.type !== s.type) return;
    compared++;
    if (beatsLast(s, p, kind)) beat++;
  });
  return { beat, compared };
}

/**
 * Which sets of one exercise in a running workout are personal records (v0.8n PR badges): a done,
 * non-warm-up set that beats the best from finished workouts and every earlier PR-eligible set of
 * this exercise today. Weight: higher estimated 1RM (up to 12 reps) or heavier weight. Reps, time,
 * distance: more of it. No badges for an exercise never done before. Returns one flag per set.
 */
export function prSets(exerciseId: string, sets: LoggedSet[], history: WorkoutLike[], kind: ExerciseKind): boolean[] {
  const before = bestFor(exerciseId, history);
  const hasHistory = before.e1rm > 0 || before.reps > 0 || before.durationSec > 0 || before.weightKg > 0 || before.distanceM > 0;
  const best = { ...before };
  return sets.map((s) => {
    if (!hasHistory || !counts(s)) return false;
    const est = s.reps && s.reps <= 12 ? e1rm(s.weightKg ?? 0, s.reps) : 0;
    const eps = 1e-9;
    let pr = false;
    if (kind === 'weight') pr = est > best.e1rm + eps || (s.weightKg ?? 0) > best.weightKg + eps;
    else if (kind === 'reps') pr = (s.reps ?? 0) > best.reps;
    else if (kind === 'distance') pr = (s.distanceM ?? 0) > best.distanceM + eps;
    else pr = (s.durationSec ?? 0) > best.durationSec;
    best.e1rm = Math.max(best.e1rm, est);
    best.weightKg = Math.max(best.weightKg, s.weightKg ?? 0);
    best.reps = Math.max(best.reps, s.reps ?? 0);
    best.durationSec = Math.max(best.durationSec, s.durationSec ?? 0);
    best.distanceM = Math.max(best.distanceM, s.distanceM ?? 0);
    return pr;
  });
}
