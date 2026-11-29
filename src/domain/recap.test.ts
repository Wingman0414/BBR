import { recapWeekForHome, weekRangeLabel, weekStartOf, weeklyRecap, type RecapWorkout } from './recap';

const at = (day: string, hour = 9) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).getTime();
function bench(day: string, kg: number, reps = 5): RecapWorkout {
  return {
    day,
    status: 'done',
    startedAt: at(day),
    finishedAt: at(day) + 3_600_000,
    exercises: [{ exerciseId: 'bench', restSec: 120, sets: [{ type: 'warmup', weightKg: 40, reps: 10, done: true }, { type: 'normal', weightKg: kg, reps, done: true }] }],
  };
}

describe('weekStartOf', () => {
  it('returns the Monday of the week', () => {
    expect(weekStartOf('2026-11-29')).toBe('2026-11-23'); // Sunday
    expect(weekStartOf('2026-11-23')).toBe('2026-11-23'); // Monday
    expect(weekStartOf('2026-11-25')).toBe('2026-11-23');
  });
});

describe('weeklyRecap', () => {
  const kinds = { bench: 'weight' as const };
  const workouts: RecapWorkout[] = [
    bench('2026-11-17', 80), // week before
    bench('2026-11-24', 85),
    bench('2026-11-27', 90),
    { ...bench('2026-11-28', 200), status: 'active' }, // still running: not counted
    bench('2026-11-30', 95), // next week
  ];
  const diary = [
    { day: '2026-11-24', kcal: 1000 },
    { day: '2026-11-24', kcal: 1200 },
    { day: '2026-11-26', kcal: 2000 },
    { day: '2026-11-30', kcal: 5000 },
  ];
  const r = weeklyRecap('2026-11-23', workouts, diary, kinds);

  it('counts finished workouts in the week only', () => {
    expect(r.workouts).toBe(2);
    expect(r.weekEnd).toBe('2026-11-29');
    expect(r.durationMs).toBe(2 * 3_600_000);
  });

  it('sums working-set volume, leaving warm-ups out', () => {
    expect(r.volumeKg).toBe(85 * 5 + 90 * 5);
    expect(r.workingSets).toBe(2);
    expect(r.previous).toEqual({ workouts: 1, volumeKg: 400 });
  });

  it('keeps the best record of each kind per exercise, compared with before the week', () => {
    const heaviest = r.records.find((x) => x.kind === 'Heaviest weight');
    expect(heaviest).toMatchObject({ value: 90, previous: 80 });
    expect(r.records.filter((x) => x.kind === 'Heaviest weight')).toHaveLength(1);
  });

  it('averages calories over days with food logged only', () => {
    expect(r.foodDays).toBe(2);
    expect(r.avgKcal).toBe(Math.round((2200 + 2000) / 2));
  });

  it('handles an empty week', () => {
    const e = weeklyRecap('2026-11-02', workouts, diary, kinds);
    expect(e).toMatchObject({ workouts: 0, volumeKg: 0, records: [], foodDays: 0, avgKcal: null });
  });

  it('never counts the first session with an exercise as a record', () => {
    const first = weeklyRecap('2026-11-16', workouts, diary, kinds);
    expect(first.records).toEqual([]);
  });
});

describe('recapWeekForHome', () => {
  it('shows this week on Sunday and last week on Monday, nothing other days', () => {
    expect(recapWeekForHome(new Date('2026-11-29T10:00:00'))).toEqual({ weekStart: '2026-11-23', label: 'This week' });
    expect(recapWeekForHome(new Date('2026-11-30T10:00:00'))).toEqual({ weekStart: '2026-11-23', label: 'Last week' });
    expect(recapWeekForHome(new Date('2026-11-28T10:00:00'))).toBeNull();
  });
});

describe('weekRangeLabel', () => {
  it('formats within and across months', () => {
    expect(weekRangeLabel('2026-11-23')).toBe('23–29 Nov');
    expect(weekRangeLabel('2026-11-30')).toBe('30 Nov – 6 Dec');
  });
});
