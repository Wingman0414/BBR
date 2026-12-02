/**
 * Milestones: counts of things done (workouts, weekly streaks, volume, records, days logged).
 * Framework-free, computed from the user's own logs; nothing is stored. Never about losing weight.
 */
import type { ExerciseKind } from './exercises';
import type { LoggedSet, WorkoutLike } from './training';
import type { UnitSystem } from './units';
import { addDays } from './dates';

export type MilestoneGroup = 'Training' | 'Consistency' | 'Strength' | 'Fuel' | 'Recover';

export interface Milestone {
  id: string;
  group: MilestoneGroup;
  title: string;
  /** Day (YYYY-MM-DD) it was reached, if it has been. */
  achievedOn?: string;
  have: number;
  need: number;
}

export interface MilestoneInput {
  /** Finished workouts with their local day. */
  workouts: (WorkoutLike & { day: string })[];
  kinds: Record<string, ExerciseKind>;
  diaryDays: string[];
  checkInDays: string[];
  weighInDays: string[];
  units: UnitSystem;
}

const LB = 0.45359237;
const counts = (s: LoggedSet) => s.done && s.type !== 'warmup';
const monday = (day: string) => {
  const d = new Date(`${day}T12:00:00`);
  return addDays(day, -((d.getDay() + 6) % 7));
};
const n = (v: number) => v.toLocaleString('en-US');

/** Builds one series: the day each threshold was crossed, given the running value after each dated event. */
function series(id: string, group: MilestoneGroup, thresholds: number[], steps: { day: string; value: number }[], title: (t: number) => string, scale = 1): Milestone[] {
  const final = steps.length ? steps[steps.length - 1]!.value : 0;
  return thresholds.map((t) => {
    const hit = steps.find((s) => s.value >= t * scale);
    return { id: `${id}-${t}`, group, title: title(t), achievedOn: hit?.day, have: Math.min(final / scale, t), need: t };
  });
}

/** Distinct sorted days, each with the running count. */
const dayCount = (days: string[]) => [...new Set(days)].sort().map((day, i) => ({ day, value: i + 1 }));

export function computeMilestones(input: MilestoneInput): Milestone[] {
  const ws = [...input.workouts].sort((a, b) => a.startedAt - b.startedAt);
  const out: Milestone[] = [];

  // Workouts finished.
  out.push(...series('workouts', 'Training', [1, 10, 25, 50, 100, 250, 500, 1000], ws.map((w, i) => ({ day: w.day, value: i + 1 })), (t) => (t === 1 ? 'First workout' : `${n(t)} workouts`)));

  // Weekly streak: consecutive weeks with at least one workout. Value = longest run so far.
  const streakSteps: { day: string; value: number }[] = [];
  let run = 0;
  let best = 0;
  let lastWeek = '';
  for (const w of ws) {
    const wk = monday(w.day);
    if (wk === lastWeek) continue;
    run = lastWeek && addDays(lastWeek, 7) === wk ? run + 1 : 1;
    lastWeek = wk;
    best = Math.max(best, run);
    streakSteps.push({ day: w.day, value: best });
  }
  out.push(...series('streak', 'Consistency', [4, 8, 12, 26, 52], streakSteps, (t) => `${t}-week streak`));

  // Total volume (weight × reps, working sets), in the user's units.
  let vol = 0;
  const volSteps = ws.map((w) => {
    for (const ex of w.exercises) for (const s of ex.sets.filter(counts)) vol += (s.weightKg ?? 0) * (s.reps ?? 0);
    return { day: w.day, value: vol };
  });
  const metric = input.units === 'metric';
  out.push(
    ...series('volume', 'Strength', metric ? [10_000, 100_000, 250_000, 500_000, 1_000_000] : [25_000, 250_000, 500_000, 1_000_000, 2_000_000], volSteps, (t) => `${n(t)} ${metric ? 'kg' : 'lb'} lifted`, metric ? 1 : LB),
  );

  // Personal records: one per exercise per workout that beat its earlier best (first sessions do not count).
  // Weighted lifts keep two bests (heaviest weight, most reps), like the records on a finished workout.
  const bestByEx = new Map<string, number>();
  let prs = 0;
  const prSteps = ws.map((w) => {
    const seen = new Set<string>();
    for (const ex of w.exercises) {
      if (seen.has(ex.exerciseId)) continue;
      seen.add(ex.exerciseId);
      const kind = input.kinds[ex.exerciseId] ?? 'weight';
      const sets = w.exercises.filter((e) => e.exerciseId === ex.exerciseId).flatMap((e) => e.sets.filter(counts));
      const measures: [string, number][] =
        kind === 'weight'
          ? [['w', Math.max(0, ...sets.map((s) => s.weightKg ?? 0))], ['r', Math.max(0, ...sets.map((s) => s.reps ?? 0))]]
          : [['', Math.max(0, ...sets.map((s) => (kind === 'reps' ? s.reps ?? 0 : kind === 'distance' ? s.distanceM ?? 0 : s.durationSec ?? 0)))]];
      if (measures.every(([, v]) => v <= 0)) continue;
      const had = measures.some(([k]) => bestByEx.has(ex.exerciseId + k));
      if (had && measures.some(([k, v]) => v > (bestByEx.get(ex.exerciseId + k) ?? 0) + 1e-9)) prs++;
      for (const [k, v] of measures) bestByEx.set(ex.exerciseId + k, Math.max(bestByEx.get(ex.exerciseId + k) ?? 0, v));
    }
    return { day: w.day, value: prs };
  });
  out.push(...series('records', 'Strength', [1, 10, 25, 50, 100], prSteps, (t) => (t === 1 ? 'First personal record' : `${n(t)} personal records`)));

  out.push(...series('fuel', 'Fuel', [7, 30, 100, 365], dayCount(input.diaryDays), (t) => `${n(t)} days of food logged`));
  out.push(...series('checkin', 'Recover', [7, 30, 100], dayCount(input.checkInDays), (t) => `${n(t)} check-ins`));
  out.push(...series('weighin', 'Recover', [30, 100], dayCount(input.weighInDays), (t) => `${n(t)} days weighed in`));
  return out;
}

/** Earned milestones, newest first, and the next one to reach in each series. */
export function summarize(all: Milestone[]): { earned: Milestone[]; next: Milestone[] } {
  const earned = all.filter((m) => m.achievedOn).sort((a, b) => (b.achievedOn! > a.achievedOn! ? 1 : b.achievedOn! < a.achievedOn! ? -1 : 0));
  const seriesIds = [...new Set(all.map((m) => m.id.split('-')[0]!))];
  const next = seriesIds.map((s) => all.find((m) => m.id.startsWith(`${s}-`) && !m.achievedOn)).filter((m): m is Milestone => !!m);
  return { earned, next };
}
