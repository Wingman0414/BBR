import { EXERCISES } from './exercises';
import { muscleSets, shadeLevel } from './muscleBalance';
import type { Exercise } from './exercises';
import type { WorkoutLike } from './training';

const map = new Map<string, Exercise>(EXERCISES.map((x) => [x.id, x]));
const now = Date.UTC(2026, 10, 29);
const day = 86_400_000;
const workout = (daysAgo: number, exerciseId: string, sets: { type?: 'warmup' | 'normal'; done?: boolean }[], finished = true): WorkoutLike => ({
  startedAt: now - daysAgo * day,
  finishedAt: finished ? now - daysAgo * day + 3_600_000 : undefined,
  exercises: [{ exerciseId, restSec: 90, sets: sets.map((x) => ({ type: x.type ?? 'normal', weightKg: 60, reps: 8, done: x.done ?? true })) }],
});

describe('muscleSets', () => {
  it('gives 1 set to the main muscle and half to helpers, skipping warm-ups and undone sets', () => {
    const sets = muscleSets([workout(1, 'bench-press-barbell', [{ type: 'warmup' }, {}, {}, {}, { done: false }])], map, now - 7 * day);
    expect(sets.chest).toBe(3);
    expect(sets.triceps).toBe(1.5);
    expect(sets.shoulders).toBe(1.5);
    expect(sets.quads).toBe(0);
  });
  it('only counts finished workouts inside the period and skips unknown exercises', () => {
    const sets = muscleSets([workout(9, 'bench-press-barbell', [{}]), workout(1, 'bench-press-barbell', [{}], false), workout(1, 'nope', [{}])], map, now - 7 * day);
    expect(Object.values(sets).every((n) => n === 0)).toBe(true);
  });
  it('shares an older single back group across the three back regions', () => {
    const custom: Exercise = { id: 'old-row', name: 'Old row', primary: 'back', secondary: [], equipment: 'cable', kind: 'weight', custom: true };
    const sets = muscleSets([workout(0, 'old-row', [{}, {}, {}])], new Map([[custom.id, custom]]), now - 7 * day);
    expect(sets.lats).toBe(1);
    expect(sets['upper back']).toBe(1);
    expect(sets['lower back']).toBe(1);
  });
});

describe('shadeLevel', () => {
  it('bands sets into four shades', () => {
    expect([0, 0.5, 4.5, 5, 9.5, 10, 25].map(shadeLevel)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
});
