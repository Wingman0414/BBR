import type { Exercise, Muscle } from './exercises';
import type { WorkoutLike } from './training';

/** Muscles drawn on the balance map. 'full body' and 'cardio' are not regions of the body. */
export type MapMuscle = Exclude<Muscle, 'full body' | 'cardio' | 'back'>;

export const MAP_MUSCLES: MapMuscle[] = ['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'core', 'lats', 'upper back', 'lower back', 'neck', 'glutes', 'quads', 'hamstrings', 'adductors', 'abductors', 'calves'];

/** A secondary muscle earns half a set. */
export const SECONDARY_CREDIT = 0.5;

/**
 * Working sets per muscle for workouts started in [since, until). Each done, non-warm-up set counts 1 for the
 * exercise's main muscle and 0.5 for each secondary muscle. Older 'back' entries are
 * shared across the three back groups. Unknown exercises are skipped.
 */
export function muscleSets(workouts: WorkoutLike[], exercises: Map<string, Exercise>, since: number, until = Infinity, helperCredit = SECONDARY_CREDIT): Record<MapMuscle, number> {
  const out = Object.fromEntries(MAP_MUSCLES.map((m) => [m, 0])) as Record<MapMuscle, number>;
  const add = (m: Muscle, n: number) => {
    if (m === 'back') {
      for (const b of ['lats', 'upper back', 'lower back'] as const) out[b] += n / 3;
    } else if (m in out) out[m as MapMuscle] += n;
  };
  for (const w of workouts) {
    if (w.startedAt < since || w.startedAt >= until || w.finishedAt === undefined) continue;
    for (const ex of w.exercises) {
      const info = exercises.get(ex.exerciseId);
      if (!info) continue;
      const n = ex.sets.filter((s) => s.done && s.type !== 'warmup').length;
      if (!n) continue;
      add(info.primary, n);
      if (helperCredit > 0) for (const m of new Set(info.secondary)) if (m !== info.primary) add(m, n * helperCredit);
    }
  }
  for (const m of MAP_MUSCLES) out[m] = Math.round(out[m] * 10) / 10;
  return out;
}

/** Shade bands for the map: 0 none, 1 under 5 sets, 2 under 10, 3 10 or more. */
export function shadeLevel(sets: number): 0 | 1 | 2 | 3 {
  if (sets <= 0) return 0;
  if (sets < 5) return 1;
  if (sets < 10) return 2;
  return 3;
}

export const SHADE_LABEL = ['None', 'Under 5 sets', '5 to 9 sets', '10 or more'] as const;
