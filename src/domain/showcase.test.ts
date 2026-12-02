import { featuredOptions, readFeatured, readFocus, readStats, trainingStats } from './showcase';
import { EXERCISES } from './exercises';

describe('profile showcase', () => {
  it('counts workouts and a Monday-first weekly streak', () => {
    const w = (day: string) => ({ day, status: 'done' });
    // Today Sat 2026-11-28. Weeks of Nov 23, Nov 16, Nov 9 trained; Nov 2 skipped; Oct 26 trained.
    const list = [w('2026-11-24'), w('2026-11-17'), w('2026-11-21'), w('2026-11-09'), w('2026-10-27'), { day: '2026-11-25', status: 'active' }];
    expect(trainingStats(list, '2026-11-28')).toEqual({ total: 5, thisMonth: 4, weekStreak: 3 });
    // A new week without a workout yet does not break the streak.
    expect(trainingStats(list, '2026-11-30').weekStreak).toBe(3);
    // A whole missed week does.
    expect(trainingStats(list, '2026-12-07').weekStreak).toBe(0);
    expect(trainingStats([], '2026-11-28')).toEqual({ total: 0, thisMonth: 0, weekStreak: 0 });
  });

  it('offers one best per exercise done', () => {
    const map = new Map(EXERCISES.map((e) => [e.id, e]));
    const workouts = [{ startedAt: 1, exercises: [
      { exerciseId: 'bench-press-barbell', restSec: 0, sets: [{ type: 'normal' as const, weightKg: 100, reps: 1, done: true }, { type: 'normal' as const, weightKg: 80, reps: 8, done: true }] },
      { exerciseId: 'bench-press-barbell', restSec: 0, sets: [{ type: 'warmup' as const, weightKg: 200, reps: 1, done: true }] },
    ] }];
    const opts = featuredOptions(workouts, map);
    expect(opts).toHaveLength(1);
    expect(opts[0]).toMatchObject({ exerciseId: 'bench-press-barbell', kind: 'weight', value: 100, top: true });
  });

  it('reads stored extras defensively', () => {
    expect(readFocus(['Strength', 'Nope', 'Running', 'Mobility', 'Sport'])).toEqual(['Strength', 'Running', 'Mobility']);
    expect(readFocus('x')).toEqual([]);
    expect(readFeatured([{ exercise: 'Bench', kind: 'weight', value: 100, top: true }, { exercise: 'X', kind: 'odd', value: 1 }, null, { exercise: 'Plank', kind: 'time', value: 60 }])).toEqual([{ exercise: 'Bench', kind: 'weight', value: 100, top: true }, { exercise: 'Plank', kind: 'time', value: 60 }]);
    // Weighted lifts saved before v0.9e hold an estimated 1RM: they are dropped, not shown as a heaviest weight.
    expect(readFeatured([{ exercise: 'Bench', kind: 'weight', value: 116.7 }])).toEqual([]);
    expect(readStats({ total: 3.4, thisMonth: -1 })).toEqual({ total: 3, thisMonth: 0, weekStreak: 0 });
    expect(readStats(null)).toBeNull();
  });
});
