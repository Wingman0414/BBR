import { buildSharedRecap, buildSharedWorkout, readSharedRecap, readSharedWorkout } from './share';

const info = (id: string) => (id === 'bench' ? { name: 'Bench Press', kind: 'weight' as const } : id === 'run' ? { name: 'Run', kind: 'distance' as const } : undefined);

describe('shared workout', () => {
  const workout = {
    name: 'Push',
    startedAt: 1_000_000,
    finishedAt: 1_000_000 + 45 * 60_000,
    notes: 'private note',
    effort: 9,
    exercises: [
      { exerciseId: 'bench', restSec: 90, notes: 'shoulder twinge', sets: [
        { type: 'warmup' as const, weightKg: 40, reps: 10, done: true, rpe: 5 },
        { type: 'normal' as const, weightKg: 80, reps: 8, done: true, rpe: 8 },
        { type: 'normal' as const, weightKg: 80, reps: 8, done: false },
      ] },
      { exerciseId: 'run', restSec: 0, sets: [{ type: 'normal' as const, distanceM: 1000, durationSec: 300, done: true }] },
      { exerciseId: 'skipped', restSec: 0, sets: [{ type: 'normal' as const, reps: 5, done: false }] },
    ],
  };

  it('keeps only done sets and training facts', () => {
    const s = buildSharedWorkout(workout, info, [{ exerciseId: 'bench', kind: 'Heaviest weight', value: 80, previous: 75 }]);
    expect(s).toMatchObject({ v: 1, name: 'Push', durationMs: 45 * 60_000, volumeKg: 640, workingSets: 2 });
    expect(s.exercises.map((e) => e.name)).toEqual(['Bench Press', 'Run']);
    expect(s.exercises[0]!.sets).toEqual([{ type: 'warmup', weightKg: 40, reps: 10 }, { type: 'normal', weightKg: 80, reps: 8 }]);
    expect(s.records).toEqual([{ exercise: 'Bench Press', kind: 'Heaviest weight', value: 80 }]);
    const text = JSON.stringify(s);
    for (const secret of ['private note', 'shoulder twinge', 'effort', 'rpe']) expect(text).not.toContain(secret);
  });

  it('reads stored posts defensively', () => {
    expect(readSharedWorkout(null)).toBeNull();
    expect(readSharedWorkout({ v: 2 })).toBeNull();
    const r = readSharedWorkout({ v: 1, name: 'X', startedAt: 1, durationMs: -5, exercises: [{ name: 'A', kind: 'odd', sets: [{ type: 'x', reps: 'lots' }] }, 'junk'], records: [{}] });
    expect(r).toMatchObject({ durationMs: 0, exercises: [{ name: 'A', kind: 'weight', sets: [{ type: 'normal', reps: undefined }] }], records: [] });
  });
});

describe('shared recap', () => {
  const recap = { weekStart: '2026-11-23', workouts: 3, durationMs: 9_000_000, volumeKg: 7965.4, workingSets: 40, records: [{ exerciseId: 'bench', kind: 'Heaviest weight' as const, value: 100, previous: 95 }], avgKcal: 2213, foodDays: 6 };

  it('leaves calories out unless asked', () => {
    const b = buildSharedRecap(recap, () => 'Bench press', '23–29 Nov', false);
    expect(b).toEqual({ v: 2, kind: 'recap', name: 'Weekly recap 23–29 Nov', weekStart: '2026-11-23', workouts: 3, durationMs: 9_000_000, volumeKg: 7965, workingSets: 40, records: [{ exercise: 'Bench press', kind: 'Heaviest weight', value: 100 }] });
    expect(buildSharedRecap(recap, () => 'Bench press', '23–29 Nov', true)).toMatchObject({ avgKcal: 2213, foodDays: 6 });
    expect(buildSharedRecap({ ...recap, avgKcal: null, foodDays: 0 }, () => undefined, 'x', true)).not.toHaveProperty('avgKcal');
  });

  it('reads recaps defensively and keeps them apart from workouts', () => {
    const b = buildSharedRecap(recap, () => 'Bench press', '23–29 Nov', false);
    expect(readSharedRecap(b)).toEqual(b);
    expect(readSharedWorkout(b)).toBeNull();
    expect(readSharedRecap({ v: 1, name: 'Push', startedAt: 1 })).toBeNull();
    expect(readSharedRecap({ ...b, weekStart: 'soon' })).toBeNull();
    expect(readSharedRecap({ ...b, weightKg: 91, workouts: -2, avgKcal: 'lots' })).toEqual({ ...b, workouts: 0 });
  });
});
