/**
 * Weekly plan: each routine can be pinned to days of the week (0 = Monday ... 6 = Sunday).
 * Each weekday holds at most one routine; a weekday with none is a rest day, but only once a plan
 * exists. With no plan at all, the routine done longest ago comes next, so a rotation runs itself.
 * Missed days don't carry over: each date shows what is planned for its own weekday.
 */

export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export interface Schedulable {
  id?: number;
  name: string;
  createdAt: number;
  days?: number[];
}

/** Monday-first weekday (0 = Monday) of a local YYYY-MM-DD day. */
export function weekdayOf(day: string): number {
  return (new Date(`${day}T12:00:00`).getDay() + 6) % 7;
}

export function hasPlan(routines: Schedulable[]): boolean {
  return routines.some((r) => (r.days?.length ?? 0) > 0);
}

/** The routine planned for a weekday. If an old sync left two on one day, the oldest wins. */
export function routineForWeekday<T extends Schedulable>(routines: T[], weekday: number): T | undefined {
  return routines.filter((r) => r.days?.includes(weekday)).sort((a, b) => a.createdAt - b.createdAt)[0];
}

/** The routine done longest ago (or never). */
export function nextInRotation<T extends Schedulable>(routines: T[], lastDone: Map<number, number>): T | undefined {
  return [...routines].sort((a, b) => (lastDone.get(a.id!) ?? 0) - (lastDone.get(b.id!) ?? 0) || a.createdAt - b.createdAt)[0];
}

export type DayPlan<T> =
  | { kind: 'planned'; routine: T; weekday: number }
  | { kind: 'rest'; weekday: number }
  | { kind: 'rotation'; routine: T }
  | { kind: 'none' };

/** What to train on a day: the weekly plan if there is one, else the rotation. */
export function planForDay<T extends Schedulable>(routines: T[], day: string, lastDone: Map<number, number> = new Map()): DayPlan<T> {
  const weekday = weekdayOf(day);
  if (hasPlan(routines)) {
    const routine = routineForWeekday(routines, weekday);
    return routine ? { kind: 'planned', routine, weekday } : { kind: 'rest', weekday };
  }
  const routine = nextInRotation(routines, lastDone);
  return routine ? { kind: 'rotation', routine } : { kind: 'none' };
}

/** The routine id planned for each weekday, Monday first; null is rest. */
export function weekPlan(routines: Schedulable[]): (number | null)[] {
  return WEEKDAY_NAMES.map((_, i) => routineForWeekday(routines, i)?.id ?? null);
}

/** Days a routine is planned on, for a card tag, like "Mon, Thu". */
export function daysLabel(days: number[] | undefined): string {
  return [...new Set(days ?? [])].filter((d) => d >= 0 && d < 7).sort().map((d) => WEEKDAY_SHORT[d]).join(', ');
}

/** The next planned routine after a day, within a week, and how many days away it is. */
export function nextPlanned<T extends Schedulable>(routines: T[], day: string): { routine: T; inDays: number; weekday: number } | undefined {
  const start = weekdayOf(day);
  for (let n = 1; n <= 7; n++) {
    const weekday = (start + n) % 7;
    const routine = routineForWeekday(routines, weekday);
    if (routine) return { routine, inDays: n, weekday };
  }
  return undefined;
}
