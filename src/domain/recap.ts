/**
 * Weekly recap: a Monday-first week of training and food, built on the device from logged data.
 * Facts only (counts and sums of what was logged); nothing here is estimated except the
 * estimated 1RM records, which keep that name.
 */
import { addDays, localDay } from './dates';
import type { ExerciseKind } from './exercises';
import { completedSetCount, newRecords, workoutVolumeKg, type PersonalRecord, type WorkoutLike } from './training';

export interface RecapWorkout extends WorkoutLike {
  day: string;
  status: 'active' | 'done';
}

export interface RecapDiaryDay {
  day: string;
  kcal: number;
}

export interface WeeklyRecap {
  /** Monday, YYYY-MM-DD. */
  weekStart: string;
  /** Sunday, YYYY-MM-DD. */
  weekEnd: string;
  workouts: number;
  /** Total time training, in ms. */
  durationMs: number;
  volumeKg: number;
  workingSets: number;
  records: PersonalRecord[];
  /** Days with any food logged. */
  foodDays: number;
  /** Average calories over the days with food logged; null when none were. */
  avgKcal: number | null;
  /** The week before, for "vs last week". */
  previous: { workouts: number; volumeKg: number };
}

/** Monday of the week containing `day`. */
export function weekStartOf(day: string): string {
  const d = new Date(`${day}T12:00:00`);
  return addDays(day, -((d.getDay() + 6) % 7));
}

const inWeek = (day: string, start: string) => day >= start && day <= addDays(start, 6);

/**
 * Builds the recap for the week starting `weekStart`. `workouts` may hold any weeks; only finished ones count.
 * Records compare each workout with every earlier finished workout, the same rule as the workout summary.
 */
export function weeklyRecap(weekStart: string, workouts: RecapWorkout[], diaryDays: RecapDiaryDay[], kinds: Record<string, ExerciseKind>): WeeklyRecap {
  const done = workouts.filter((w) => w.status === 'done').sort((a, b) => a.startedAt - b.startedAt);
  const week = done.filter((w) => inWeek(w.day, weekStart));
  const prevStart = addDays(weekStart, -7);
  const prev = done.filter((w) => inWeek(w.day, prevStart));

  const records: PersonalRecord[] = [];
  for (const w of week) {
    const earlier = done.filter((x) => x.startedAt < w.startedAt);
    for (const r of newRecords(w, earlier, kinds)) {
      // Keep only the best record of each kind per exercise this week.
      const i = records.findIndex((x) => x.exerciseId === r.exerciseId && x.kind === r.kind);
      if (i < 0) records.push(r);
      else if (r.value > records[i]!.value) records[i] = { ...r, previous: records[i]!.previous };
    }
  }

  const kcalByDay = new Map<string, number>();
  for (const d of diaryDays) if (inWeek(d.day, weekStart)) kcalByDay.set(d.day, (kcalByDay.get(d.day) ?? 0) + d.kcal);
  const foodDays = kcalByDay.size;
  const kcalTotal = [...kcalByDay.values()].reduce((a, n) => a + n, 0);

  return {
    weekStart,
    weekEnd: addDays(weekStart, 6),
    workouts: week.length,
    durationMs: week.reduce((a, w) => a + Math.max(0, (w.finishedAt ?? w.startedAt) - w.startedAt), 0),
    volumeKg: Math.round(week.reduce((a, w) => a + workoutVolumeKg(w), 0)),
    workingSets: week.reduce((a, w) => a + completedSetCount(w), 0),
    records,
    foodDays,
    avgKcal: foodDays ? Math.round(kcalTotal / foodDays) : null,
    previous: { workouts: prev.length, volumeKg: Math.round(prev.reduce((a, w) => a + workoutVolumeKg(w), 0)) },
  };
}

/**
 * Which week the Home card shows: on Sunday, the week ending today; on Monday, the week that just ended.
 * Other days show no card (the recap is still in Calendar's link and the recap page).
 */
export function recapWeekForHome(today: Date = new Date()): { weekStart: string; label: 'This week' | 'Last week' } | null {
  const day = localDay(today);
  if (today.getDay() === 0) return { weekStart: weekStartOf(day), label: 'This week' };
  if (today.getDay() === 1) return { weekStart: addDays(weekStartOf(day), -7), label: 'Last week' };
  return null;
}

/** "24–30 Nov" or "28 Nov – 4 Dec". */
export function weekRangeLabel(weekStart: string): string {
  const a = new Date(`${weekStart}T12:00:00`);
  const b = new Date(`${addDays(weekStart, 6)}T12:00:00`);
  const day = (d: Date) => d.getDate();
  const mon = (d: Date) => d.toLocaleDateString('en-US', { month: 'short' });
  return a.getMonth() === b.getMonth() ? `${day(a)}–${day(b)} ${mon(b)}` : `${day(a)} ${mon(a)} – ${day(b)} ${mon(b)}`;
}
