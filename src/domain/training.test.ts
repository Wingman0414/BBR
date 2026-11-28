import { bestFor, completedSetCount, e1rm, formatDuration, exerciseHistory, newRecords, nextWeightSuggestion, previousSets, progressionSuggestions, setsFromPlan, workoutVolumeKg, type WorkoutLike } from './training';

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

describe('exerciseHistory', () => {
  it('gives one point per session, oldest first, counting only ticked working sets', () => {
    const a = { ...w([[40, 10, true, 'warmup'], [100, 5], [90, 8], [110, 1, false]]), startedAt: 2000 };
    const b = { ...w([[80, 15], [85, 3], [85, 5]]), startedAt: 1000 };
    const other = { ...w([[50, 5]], {}, 'squat'), startedAt: 3000 };
    const pts = exerciseHistory('bench', [a, other, b]);
    expect(pts.map((p) => p.at)).toEqual([1000, 2000]);
    expect(pts[1]!.bestSet).toEqual({ weightKg: 100, reps: 5 });
    expect(pts[1]!.volumeKg).toBe(500 + 720);
    expect(pts[1]!.e1rm).toBeCloseTo(116.67, 2);
    // 80 × 15 is over 12 reps, so it is left out of the 1RM; ties on weight keep the set with more reps.
    expect(pts[0]!.e1rm).toBeCloseTo(e1rm(85, 5), 5);
    expect(pts[0]!.bestSet).toEqual({ weightKg: 85, reps: 5 });
    expect(pts[0]!.mostReps).toBe(15);
    expect(pts[0]!.totalReps).toBe(23);
  });

  it('skips sessions with no counted sets', () => {
    expect(exerciseHistory('bench', [w([[60, 8, false], [40, 10, true, 'warmup']])])).toEqual([]);
  });
});

describe('nextWeightSuggestion', () => {
  it('suggests an increase when every planned working set hit the top of the range', () => {
    const last = w([[100, 10], [100, 10], [100, 10]], { repsMin: 8, repsMax: 10, plannedWorkingSets: 3 });
    expect(nextWeightSuggestion('bench', [last], 2.5)).toEqual({ exerciseId: 'bench', last: { weightKg: 100, reps: 10 }, kind: 'increase', toKg: 102.5, repsMax: 10 });
  });

  it('suggests repeating the weight when a set fell short', () => {
    const last = w([[100, 10], [100, 8]], { repsMin: 8, repsMax: 10, plannedWorkingSets: 2 });
    expect(nextWeightSuggestion('bench', [last], 2.5)).toMatchObject({ kind: 'repeat', toKg: 100, last: { weightKg: 100, reps: 10 }, repsMax: 10 });
  });

  it('repeats when there is no rep range, and uses the most recent session with the exercise', () => {
    const newest = w([[50, 5]], {}, 'squat');
    const older = w([[80, 6], [77.5, 8]]);
    expect(nextWeightSuggestion('bench', [newest, older], 2.5)).toMatchObject({ kind: 'repeat', toKg: 80, last: { weightKg: 80, reps: 6 } });
    expect(nextWeightSuggestion('deadlift', [newest, older], 2.5)).toBeUndefined();
  });

  it('ignores warm-ups and sessions with no ticked weighted sets', () => {
    const empty = w([[60, 8, false], [40, 10, true, 'warmup']]);
    const older = w([[70, 8]]);
    expect(nextWeightSuggestion('bench', [empty, older], 2.5)?.last).toEqual({ weightKg: 70, reps: 8 });
  });
});
