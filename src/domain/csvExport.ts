/** Spreadsheet (CSV) exports of the user's own logs. Framework-free. Photos are never included. */
import { toCsv } from './csv';
import { MICROS, type Nutrients } from './nutrition';
import type { WorkoutLike } from './training';
import type { CheckInLike } from './readiness';

const KG_TO_LB = 1 / 0.45359237;
const r = (v: number | undefined, dp = 1) => (v === undefined ? '' : Math.round(v * 10 ** dp) / 10 ** dp);
const pad = (n: number) => String(n).padStart(2, '0');
/** "2026-07-15 09:52" in local time. */
export const localStamp = (t: number | undefined) => {
  if (t === undefined) return '';
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export function workoutsCsv(workouts: (WorkoutLike & { name: string; day: string; notes?: string })[], exerciseName: (id: string) => string): string {
  const rows: unknown[][] = [];
  for (const w of [...workouts].sort((a, b) => a.startedAt - b.startedAt)) {
    for (const ex of w.exercises) {
      let n = 0;
      for (const s of ex.sets) {
        if (!s.done) continue;
        n++;
        rows.push([
          w.day, localStamp(w.startedAt), localStamp(w.finishedAt), w.name, exerciseName(ex.exerciseId), n, s.type,
          r(s.weightKg, 2), s.weightKg === undefined ? '' : r(s.weightKg * KG_TO_LB, 1), s.reps ?? '', s.distanceM ?? '', s.durationSec ?? '', s.rpe ?? '',
          ex.supersetGroup ?? '', ex.notes ?? '', w.notes ?? '',
        ]);
      }
    }
  }
  return toCsv(
    ['date', 'start_time', 'end_time', 'workout', 'exercise', 'set_number', 'set_type', 'weight_kg', 'weight_lb', 'reps', 'distance_m', 'duration_sec', 'rpe', 'superset', 'exercise_notes', 'workout_notes'],
    rows,
  );
}

const MACRO_COLS: [keyof Nutrients, string][] = [
  ['kcal', 'kcal'], ['proteinG', 'protein_g'], ['carbsG', 'carbs_g'], ['fatG', 'fat_g'], ['fiberG', 'fiber_g'], ['sugarG', 'sugar_g'], ['satFatG', 'sat_fat_g'], ['sodiumMg', 'sodium_mg'],
];
const MICRO_COLS: [keyof Nutrients, string][] = MICROS.map((k) => [k, k.replace(/([A-Z])/g, '_$1').toLowerCase()]);

export function diaryCsv(entries: { day: string; meal: string; foodName: string; brand?: string; source: string; quantity: number; servingLabel: string; nutrients: Nutrients; at: number }[]): string {
  const cols = [...MACRO_COLS, ...MICRO_COLS];
  return toCsv(
    ['date', 'logged_at', 'meal', 'food', 'brand', 'source', 'amount', 'serving', ...cols.map(([, h]) => h)],
    [...entries]
      .sort((a, b) => (a.day === b.day ? a.at - b.at : a.day < b.day ? -1 : 1))
      .map((e) => [e.day, localStamp(e.at), e.meal, e.foodName, e.brand ?? '', e.source, e.quantity, e.servingLabel, ...cols.map(([k]) => r(e.nutrients[k], 2))]),
  );
}

export function weightCsv(weights: { day: string; kg: number; note?: string }[]): string {
  return toCsv(['date', 'weight_kg', 'weight_lb', 'note'], [...weights].sort((a, b) => (a.day < b.day ? -1 : 1)).map((w) => [w.day, r(w.kg, 2), r(w.kg * KG_TO_LB, 1), w.note ?? '']));
}

export function measurementsCsv(rows: { day: string; site: string; cm: number }[]): string {
  return toCsv(['date', 'site', 'cm', 'in'], [...rows].sort((a, b) => (a.day < b.day ? -1 : 1)).map((m) => [m.day, m.site, r(m.cm, 1), r(m.cm / 2.54, 1)]));
}

export function checkInsCsv(rows: (CheckInLike & { note?: string })[]): string {
  return toCsv(
    ['date', 'sleep_hours', 'sleep_quality_1_5', 'soreness_1_5', 'energy_1_5', 'stress_1_5', 'note'],
    [...rows].sort((a, b) => (a.day < b.day ? -1 : 1)).map((c) => [c.day, c.sleepHours ?? '', c.sleepQuality ?? '', c.soreness ?? '', c.energy ?? '', c.stress ?? '', c.note ?? '']),
  );
}
