import { beatsLast, ghostScore, type LoggedSet } from './training';

const s = (weightKg: number | undefined, reps: number | undefined, extra: Partial<LoggedSet> = {}): LoggedSet => ({ type: 'normal', weightKg, reps, done: true, ...extra });

describe('beatsLast', () => {
  it('counts more weight at the same reps, or more reps at the same weight', () => {
    expect(beatsLast(s(62.5, 8), s(60, 8), 'weight')).toBe(true);
    expect(beatsLast(s(60, 9), s(60, 8), 'weight')).toBe(true);
    expect(beatsLast(s(60, 8), s(60, 8), 'weight')).toBe(false);
  });
  it('does not count a heavier set with fewer reps', () => {
    expect(beatsLast(s(70, 5), s(60, 8), 'weight')).toBe(false);
  });
  it('ignores warm-ups, undone sets, changed set types and empty sets', () => {
    expect(beatsLast(s(80, 8, { type: 'warmup' }), s(60, 8, { type: 'warmup' }), 'weight')).toBe(false);
    expect(beatsLast(s(80, 8, { done: false }), s(60, 8), 'weight')).toBe(false);
    expect(beatsLast(s(80, 8, { type: 'drop' }), s(60, 8), 'weight')).toBe(false);
    expect(beatsLast(s(80, 8), undefined, 'weight')).toBe(false);
    expect(beatsLast(s(80, 8), s(undefined, 8), 'weight')).toBe(false);
  });
  it('handles reps, time and distance exercises', () => {
    expect(beatsLast(s(undefined, 12), s(undefined, 10), 'reps')).toBe(true);
    expect(beatsLast(s(undefined, undefined, { durationSec: 65 }), s(undefined, undefined, { durationSec: 60 }), 'time')).toBe(true);
    expect(beatsLast(s(undefined, undefined, { distanceM: 5100, durationSec: 1800 }), s(undefined, undefined, { distanceM: 5000, durationSec: 1700 }), 'distance')).toBe(true);
    expect(beatsLast(s(undefined, undefined, { distanceM: 5000, durationSec: 1650 }), s(undefined, undefined, { distanceM: 5000, durationSec: 1700 }), 'distance')).toBe(true);
    expect(beatsLast(s(undefined, undefined, { distanceM: 5000, durationSec: 1750 }), s(undefined, undefined, { distanceM: 5000, durationSec: 1700 }), 'distance')).toBe(false);
  });
});

describe('ghostScore', () => {
  it('counts beaten sets out of done working sets that had a last time', () => {
    const prev = [s(60, 8), s(60, 8)];
    const cur = [s(40, 10, { type: 'warmup' }), s(60, 10), s(60, 8), s(60, 6)];
    // Sets line up by position. The warm-up is skipped and sets 3 and 4 have no last time.
    expect(ghostScore([s(60, 10), s(60, 8), s(60, 6)], prev, 'weight')).toEqual({ beat: 1, compared: 2 });
    expect(ghostScore(cur, prev, 'weight')).toEqual({ beat: 1, compared: 1 });
    expect(ghostScore([s(60, 10, { done: false })], prev, 'weight')).toEqual({ beat: 0, compared: 0 });
  });
});
