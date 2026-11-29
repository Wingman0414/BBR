import { computeMilestones, summarize } from './milestones';
import type { LoggedSet } from './training';
import { addDays } from './dates';

const set = (weightKg: number, reps: number, type: LoggedSet['type'] = 'normal'): LoggedSet => ({ type, weightKg, reps, done: true });
const workout = (day: string, sets: LoggedSet[], exerciseId = 'bench') => ({ day, startedAt: Date.parse(`${day}T10:00:00`), exercises: [{ exerciseId, restSec: 90, sets }] });

const base = { kinds: { bench: 'weight' as const }, diaryDays: [], checkInDays: [], weighInDays: [], units: 'metric' as const };

describe('milestones', () => {
  it('dates the first workout and counts workouts', () => {
    const ws = Array.from({ length: 12 }, (_, i) => workout(addDays('2026-01-05', i * 2), [set(60, 5)]));
    const m = computeMilestones({ ...base, workouts: ws });
    expect(m.find((x) => x.id === 'workouts-1')!.achievedOn).toBe('2026-01-05');
    expect(m.find((x) => x.id === 'workouts-10')!.achievedOn).toBe(addDays('2026-01-05', 18));
    expect(m.find((x) => x.id === 'workouts-25')).toMatchObject({ achievedOn: undefined, have: 12, need: 25 });
  });

  it('finds the longest weekly streak, broken by a missed week', () => {
    const days = ['2026-01-05', '2026-01-12', '2026-01-19', '2026-02-09', '2026-02-16', '2026-02-23', '2026-03-02', '2026-03-09'];
    const m = computeMilestones({ ...base, workouts: days.map((d) => workout(d, [set(60, 5)])) });
    expect(m.find((x) => x.id === 'streak-4')!.achievedOn).toBe('2026-03-02');
    expect(m.find((x) => x.id === 'streak-8')).toMatchObject({ have: 5 });
  });

  it('adds working-set volume, skipping warm-ups, in kg or lb', () => {
    const ws = [workout('2026-01-05', [set(20, 10, 'warmup'), set(100, 50), set(100, 50)])]; // 10,000 kg
    expect(computeMilestones({ ...base, workouts: ws }).find((x) => x.id === 'volume-10000')!.achievedOn).toBe('2026-01-05');
    const lb = computeMilestones({ ...base, units: 'imperial', workouts: ws });
    expect(lb.find((x) => x.id === 'volume-25000')!.achievedOn).toBeUndefined(); // 22,046 lb
    expect(Math.round(lb.find((x) => x.id === 'volume-25000')!.have)).toBe(22046);
  });

  it('counts personal records after the first session only', () => {
    const ws = [workout('2026-01-05', [set(100, 5)]), workout('2026-01-07', [set(100, 5)]), workout('2026-01-09', [set(105, 5)])];
    const m = computeMilestones({ ...base, workouts: ws });
    expect(m.find((x) => x.id === 'records-1')!.achievedOn).toBe('2026-01-09');
  });

  it('counts distinct days for food, check-ins and weigh-ins, and summarizes', () => {
    const days = Array.from({ length: 8 }, (_, i) => addDays('2026-02-01', i));
    const m = computeMilestones({ ...base, workouts: [], diaryDays: [...days, days[0]!], checkInDays: days.slice(0, 7), weighInDays: [] });
    expect(m.find((x) => x.id === 'fuel-7')!.achievedOn).toBe(days[6]);
    expect(m.find((x) => x.id === 'checkin-7')!.achievedOn).toBe(days[6]);
    const { earned, next } = summarize(m);
    expect(earned.map((x) => x.id)).toEqual(['fuel-7', 'checkin-7']);
    expect(next.map((x) => x.id)).toContain('fuel-30');
    expect(next.map((x) => x.id)).toContain('workouts-1');
  });
});
