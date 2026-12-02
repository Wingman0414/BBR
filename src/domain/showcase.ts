/**
 * What a BBR profile can show beyond name and bio (BBR Connect): training stats, up to 3 featured
 * lifts the member picks, and up to 3 focus tags. Only training facts: never body, food or goals.
 */
import { addDays, localDay } from './dates';
import type { Exercise, ExerciseKind } from './exercises';
import { bestFor, type WorkoutLike } from './training';

export const FOCUS_TAGS = ['Strength', 'Hypertrophy', 'Powerlifting', 'Olympic lifting', 'Running', 'Cycling', 'Conditioning', 'Mobility', 'Calisthenics', 'Sport'] as const;
export type FocusTag = (typeof FOCUS_TAGS)[number];
export const MAX_FOCUS = 3;
export const MAX_FEATURED = 3;

export interface TrainingStats {
  total: number;
  thisMonth: number;
  /** Weeks in a row (Monday-first) with at least one workout, up to this week. Rest days never break it. */
  weekStreak: number;
}

export interface FeaturedLift {
  exercise: string;
  kind: ExerciseKind;
  /** Heaviest weight in kg, reps, seconds or metres, by kind. */
  value: number;
  /** Set on weighted lifts saved since v0.9e, whose value is the heaviest weight. Older ones held an estimated 1RM and are dropped. */
  top?: true;
}

const monday = (day: string) => {
  const d = new Date(`${day}T12:00:00`);
  return addDays(day, -((d.getDay() + 6) % 7));
};

export function trainingStats(workouts: { day: string; status: string }[], today = localDay()): TrainingStats {
  const done = workouts.filter((w) => w.status === 'done');
  const month = today.slice(0, 7);
  const weeks = new Set(done.map((w) => monday(w.day)));
  let week = monday(today);
  // The current week counts once it has a workout; until then the streak runs to last week.
  if (!weeks.has(week)) week = addDays(week, -7);
  let streak = 0;
  while (weeks.has(week)) {
    streak++;
    week = addDays(week, -7);
  }
  return { total: done.length, thisMonth: done.filter((w) => w.day.startsWith(month)).length, weekStreak: streak };
}

export interface FeaturedOption extends FeaturedLift {
  exerciseId: string;
}

/** One best per exercise the member has done: heaviest weight for weighted lifts, else most reps, longest time or distance. */
export function featuredOptions(workouts: WorkoutLike[], exercises: Map<string, Exercise>): FeaturedOption[] {
  const ids = new Set(workouts.flatMap((w) => w.exercises.map((e) => e.exerciseId)));
  const out: FeaturedOption[] = [];
  for (const id of ids) {
    const info = exercises.get(id);
    if (!info) continue;
    const best = bestFor(id, workouts);
    const value = info.kind === 'weight' ? best.weightKg : info.kind === 'reps' ? best.reps : info.kind === 'time' ? best.durationSec : best.distanceM;
    if (value > 0) out.push({ exerciseId: id, exercise: info.name, kind: info.kind, value: Math.round(value * 10) / 10, ...(info.kind === 'weight' ? { top: true as const } : {}) });
  }
  return out.sort((a, b) => a.exercise.localeCompare(b.exercise));
}

/** Reads stored profile extras defensively. */
export function readFocus(raw: unknown): FocusTag[] {
  return Array.isArray(raw) ? (raw.filter((t) => (FOCUS_TAGS as readonly string[]).includes(t)) as FocusTag[]).slice(0, MAX_FOCUS) : [];
}
export function readFeatured(raw: unknown): FeaturedLift[] {
  const kinds: ExerciseKind[] = ['weight', 'reps', 'time', 'distance'];
  return (Array.isArray(raw) ? raw : [])
    .filter((f): f is FeaturedLift => !!f && typeof f.exercise === 'string' && kinds.includes(f.kind) && typeof f.value === 'number' && f.value > 0)
    // Weighted lifts saved before v0.9e hold an estimated 1RM, which BBR no longer shows.
    .filter((f) => f.kind !== 'weight' || f.top === true)
    .slice(0, MAX_FEATURED)
    .map((f) => ({ exercise: f.exercise.slice(0, 80), kind: f.kind, value: f.value, ...(f.kind === 'weight' ? { top: true as const } : {}) }));
}
export function readStats(raw: unknown): TrainingStats | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<TrainingStats>;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
  return { total: n(s.total), thisMonth: n(s.thisMonth), weekStreak: n(s.weekStreak) };
}
