import { addDays, localDay } from './dates';
import { routineForWeekday, weekdayOf, type Schedulable } from './schedule';

/** A month as YYYY-MM. */
export type MonthKey = string;

export function monthOf(day: string): MonthKey {
  return day.slice(0, 7);
}

export function isMonthKey(s: string | null | undefined): s is MonthKey {
  return !!s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

export function isDayKey(s: string | null | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return localDay(new Date(`${s}T12:00:00`)) === s;
}

export function shiftMonth(month: MonthKey, n: number): MonthKey {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(y, m - 1 + n, 1, 12);
  return localDay(d).slice(0, 7);
}

export function monthLabel(month: MonthKey): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(y, m - 1, 1, 12).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

/**
 * Monday-first weeks covering the month, padded with days from the months around it.
 * Always whole weeks; 4 to 6 rows.
 */
export function monthGrid(month: MonthKey): string[][] {
  const first = `${month}-01`;
  const offset = (new Date(`${first}T12:00:00`).getDay() + 6) % 7;
  let day = addDays(first, -offset);
  const weeks: string[][] = [];
  do {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(day);
      day = addDays(day, 1);
    }
    weeks.push(week);
  } while (monthOf(day) === month);
  return weeks;
}

export interface CalendarInput {
  workouts: { day: string; status: 'active' | 'done'; name: string }[];
  diary: { day: string; nutrients: { kcal: number; proteinG: number } }[];
  plan: { day: string; loggedEntryId?: number; loggedEntryUid?: string }[];
  weights: { day: string }[];
  measurements: { day: string }[];
  checkIns: { day: string }[];
}

export interface DaySummary {
  workouts: number;
  workoutNames: string[];
  activeWorkout: boolean;
  foodEntries: number;
  kcal: number;
  proteinG: number;
  /** Planned meal items not yet in the diary. */
  plannedLeft: number;
  plannedTotal: number;
  weighIn: boolean;
  measured: boolean;
  checkIn: boolean;
  /** Routine from the weekly plan, on today and later days with no workout yet. */
  plannedWorkout?: string;
}

const empty = (): DaySummary => ({
  workouts: 0, workoutNames: [], activeWorkout: false, foodEntries: 0, kcal: 0, proteinG: 0,
  plannedLeft: 0, plannedTotal: 0, weighIn: false, measured: false, checkIn: false,
});

/** Per-day totals for the calendar. Days with nothing logged or planned are left out. */
export function summarizeDays(input: CalendarInput): Map<string, DaySummary> {
  const out = new Map<string, DaySummary>();
  const at = (day: string) => {
    let s = out.get(day);
    if (!s) out.set(day, (s = empty()));
    return s;
  };
  for (const w of input.workouts) {
    const s = at(w.day);
    if (w.status === 'active') s.activeWorkout = true;
    else s.workouts += 1;
    s.workoutNames.push(w.name);
  }
  for (const e of input.diary) {
    const s = at(e.day);
    s.foodEntries += 1;
    s.kcal += e.nutrients.kcal;
    s.proteinG += e.nutrients.proteinG;
  }
  for (const p of input.plan) {
    const s = at(p.day);
    s.plannedTotal += 1;
    if (p.loggedEntryId === undefined && !p.loggedEntryUid) s.plannedLeft += 1;
  }
  for (const w of input.weights) at(w.day).weighIn = true;
  for (const m of input.measurements) at(m.day).measured = true;
  for (const c of input.checkIns) at(c.day).checkIn = true;
  return out;
}

/** Mark today and later days with the routine the weekly plan has for them, unless a workout is already logged. */
export function addPlannedWorkouts(summary: Map<string, DaySummary>, days: string[], routines: Schedulable[], today = localDay()): Map<string, DaySummary> {
  for (const day of days) {
    if (day < today) continue;
    const s = summary.get(day);
    if (s && (s.workouts || s.activeWorkout)) continue;
    const r = routineForWeekday(routines, weekdayOf(day));
    if (!r) continue;
    if (s) s.plannedWorkout = r.name;
    else summary.set(day, { ...empty(), plannedWorkout: r.name });
  }
  return summary;
}

/** Spoken summary for a day cell, so the grid makes sense without seeing the dots. */
export function dayAriaLabel(day: string, s: DaySummary | undefined, today = localDay()): string {
  const date = new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const parts: string[] = [];
  if (s) {
    if (s.activeWorkout) parts.push('workout in progress');
    if (s.workouts) parts.push(s.workouts === 1 ? '1 workout' : `${s.workouts} workouts`);
    if (s.plannedWorkout) parts.push(`${s.plannedWorkout} planned`);
    if (s.foodEntries) parts.push(`food logged, ${Math.round(s.kcal).toLocaleString('en-US')} kcal`);
    if (s.plannedLeft) parts.push(s.plannedLeft === 1 ? '1 planned meal item' : `${s.plannedLeft} planned meal items`);
    if (s.weighIn) parts.push('weigh-in');
    if (s.measured) parts.push('measurements');
    if (s.checkIn) parts.push('check-in');
  }
  const prefix = day === today ? `Today, ${date}` : date;
  return parts.length ? `${prefix}: ${parts.join(', ')}` : `${prefix}: nothing logged`;
}

export interface MonthTotals {
  workouts: number;
  foodDays: number;
  weighIns: number;
  checkIns: number;
}

export function monthTotals(month: MonthKey, days: Map<string, DaySummary>): MonthTotals {
  const t: MonthTotals = { workouts: 0, foodDays: 0, weighIns: 0, checkIns: 0 };
  for (const [day, s] of days) {
    if (monthOf(day) !== month) continue;
    t.workouts += s.workouts;
    if (s.foodEntries) t.foodDays += 1;
    if (s.weighIn) t.weighIns += 1;
    if (s.checkIn) t.checkIns += 1;
  }
  return t;
}
