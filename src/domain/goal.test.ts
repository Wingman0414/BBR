import { goalProblem, projectGoal } from './goal';
import type { WeightPoint } from './trend';
import { addDays } from './dates';

const today = '2026-11-29';
/** Daily weigh-ins for `days` days ending today, changing by `perWeek` kg a week. */
const series = (start: number, perWeek: number, days = 35): WeightPoint[] =>
  Array.from({ length: days }, (_, i) => ({ day: addDays(today, i - days + 1), kg: start + (perWeek / 7) * i }));

describe('goal weight', () => {
  it('refuses goals outside sane limits or below a BMI of 18.5', () => {
    expect(goalProblem(20, 180)).toMatch(/between 30 and 300/);
    expect(goalProblem(58, 180)).toMatch(/BMI of 18.5/); // 17.9
    expect(goalProblem(60, 180)).toBeNull(); // 18.5
    expect(goalProblem(50, null)).toBeNull();
  });

  it('projects a date from the 4-week trend', () => {
    const p = projectGoal(series(90, -0.5), 84, today);
    expect(p.kind).toBe('eta');
    if (p.kind !== 'eta') return;
    expect(p.perWeekKg).toBeCloseTo(-0.5, 1);
    expect(p.weeks).toBeGreaterThan(7);
    expect(p.weeks).toBeLessThan(9);
    expect(p.date > today).toBe(true);
    expect(p.fasterThanSafe).toBe(false);
  });

  it('flags a pace faster than the safety limit', () => {
    const p = projectGoal(series(90, -1.5), 75, today);
    expect(p.kind === 'eta' && p.fasterThanSafe).toBe(true);
  });

  it('handles reached, moving away, too slow, and too little data', () => {
    expect(projectGoal(series(80, 0), 80.3, today).kind).toBe('reached');
    expect(projectGoal(series(85, 0.3), 80, today).kind).toBe('not-toward');
    expect(projectGoal(series(85, 0), 80, today).kind).toBe('not-toward');
    expect(projectGoal(series(100, -0.1), 80, today).kind).toBe('too-far');
    expect(projectGoal(series(85, -0.5, 5), 80, today).kind).toBe('no-trend');
    expect(projectGoal([], 80, today).kind).toBe('no-data');
  });
});
