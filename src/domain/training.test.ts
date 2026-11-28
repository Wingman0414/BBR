import { bestFor, completedSetCount, e1rm, formatDuration, newRecords, previousSets, progressionSuggestions, setsFromPlan, workoutVolumeKg, type WorkoutLike } from './training';

const w = (sets: [number, number, boolean?, ('warmup' | 'normal')?][], extra: Partial<WorkoutLike['exercises'][number]> = {}, id = 'bench'): WorkoutLike => ({
  startedAt: 0,
  exercises: [{ exerciseId: id, restSec: 120, ...extra, sets: sets.map(([weightKg, reps, done = true, type = 'normal']) => ({ weightKg, reps, done, type })) }],
});

describe('e1rm', () => {
  it('uses the Epley formula', () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 5)).toBeCloseTo(116.67, 2);
    expect(e1rm(0, 5)).toBe(0);
  });
});

describe('volume and counts', () => {
  it('counts only completed working sets', () => {
    const x = w([[40, 10, true, 'warmup'], [80, 8], [80, 8], [80, 6, false]]);
    expect(workoutVolumeKg(x)).toBe(1280);
    expect(completedSetCount(x)).toBe(2);
  });
});

describe('records', () => {
  const kinds = { bench: 'weight' as const, plank: 'time' as const };
  it('finds a new estimated 1RM and heaviest weight', () => {
    const earlier = [w([[80, 8], [80, 8]])];
    const now = w([[85, 6], [82.5, 8]]);
    const recs = newRecords(now, earlier, kinds).map((r) => r.kind);
    expect(recs).toEqual(['Estimated 1RM', 'Heaviest weight']);
  });
  it('does not call a first-ever session a record', () => {
    expect(newRecords(w([[80, 8]]), [], kinds)).toEqual([]);
  });
  it('ignores warmups and unticked sets', () => {
    const earlier = [w([[80, 8]])];
    expect(newRecords(w([[200, 1, true, 'warmup'], [300, 1, false]]), earlier, kinds)).toEqual([]);
  });
  it('tracks time for timed exercises', () => {
    const t = (sec: number): WorkoutLike => ({ startedAt: 0, exercises: [{ exerciseId: 'plank', restSec: 60, sets: [{ type: 'normal', durationSec: sec, done: true }] }] });
    expect(newRecords(t(90), [t(60)], kinds)[0]?.kind).toBe('Longest time');
  });
  it('reports bests', () => {
    expect(bestFor('bench', [w([[80, 8]]), w([[90, 3]])]).weightKg).toBe(90);
  });
});

describe('previous sets and pre-fill', () => {
  it('uses the newest workout that has the exercise', () => {
    const newest = w([[60, 10]], {}, 'squat');
    const older = w([[80, 8], [80, 7]]);
    expect(previousSets('bench', [newest, older]).map((s) => s.reps)).toEqual([8, 7]);
  });
  it('pre-fills planned sets from the last session', () => {
    const sets = setsFromPlan([{ type: 'warmup', repsMax: 10 }, { type: 'normal', repsMin: 6, repsMax: 8 }, { type: 'normal', repsMin: 6, repsMax: 8 }], [{ type: 'warmup', weightKg: 40, reps: 10, done: true }, { type: 'normal', weightKg: 80, reps: 8, done: true }]);
    expect(sets.map((s) => [s.weightKg, s.reps, s.done])).toEqual([[40, 10, false], [80, 8, false], [undefined, 8, false]]);
  });
});

describe('progression', () => {
  it('suggests more weight only when every working set hit the top of the range', () => {
    expect(progressionSuggestions(w([[80, 8], [80, 8]], { repsMin: 6, repsMax: 8 }), 2.5)).toEqual([{ exerciseId: 'bench', fromKg: 80, toKg: 82.5 }]);
    expect(progressionSuggestions(w([[80, 8], [80, 7]], { repsMin: 6, repsMax: 8 }), 2.5)).toEqual([]);
    expect(progressionSuggestions(w([[80, 8]]), 2.5)).toEqual([]);
  });

  it('does not suggest more weight when planned sets were skipped', () => {
    expect(progressionSuggestions(w([[80, 8]], { repsMin: 6, repsMax: 8, plannedWorkingSets: 3 }), 2.5)).toEqual([]);
    expect(progressionSuggestions(w([[80, 8], [80, 8], [80, 8]], { repsMin: 6, repsMax: 8, plannedWorkingSets: 3 }), 2.5)).toHaveLength(1);
  });
});

describe('formatDuration', () => {
  it('formats minutes and hours', () => {
    expect(formatDuration(72_000)).toBe('1:12');
    expect(formatDuration(3_725_000)).toBe('1:02:05');
  });
});
