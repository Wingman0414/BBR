import { describe, expect, it } from 'vitest';
import { prSets, type LoggedSet, type WorkoutLike } from './training';

const s = (weightKg: number, reps: number, done = true, type: LoggedSet['type'] = 'normal'): LoggedSet => ({ type, weightKg, reps, done });
const past: WorkoutLike[] = [{ startedAt: 1, finishedAt: 2, exercises: [{ exerciseId: 'bench', restSec: 90, sets: [s(60, 8), s(60, 8)] }] }];

describe('prSets', () => {
  it('flags sets that beat the best so far, once', () => {
    expect(prSets('bench', [s(60, 8), s(60, 10), s(60, 10), s(65, 8)], past, 'weight')).toEqual([false, true, false, true]);
  });
  it('ignores warm-ups, unticked sets and first-ever exercises', () => {
    expect(prSets('bench', [s(80, 5, true, 'warmup'), s(80, 5, false)], past, 'weight')).toEqual([false, false]);
    expect(prSets('squat', [s(100, 5)], past, 'weight')).toEqual([false]);
  });
});
