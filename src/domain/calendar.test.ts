import { dayAriaLabel, isDayKey, isMonthKey, monthGrid, monthTotals, shiftMonth, summarizeDays } from './calendar';

describe('calendar', () => {
  it('builds whole Monday-first weeks around the month', () => {
    const nov = monthGrid('2026-11'); // 1 Nov 2026 is a Sunday
    expect(nov[0]![0]).toBe('2026-10-26');
    expect(nov[0]![6]).toBe('2026-11-01');
    expect(nov[nov.length - 1]![6]).toBe('2026-12-06');
    expect(nov).toHaveLength(6);
    const feb = monthGrid('2027-02'); // 1 Feb 2027 is a Monday, 28 days
    expect(feb).toHaveLength(4);
    expect(feb[0]![0]).toBe('2027-02-01');
    expect(feb[3]![6]).toBe('2027-02-28');
  });

  it('moves between months across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-03', -13)).toBe('2025-02');
  });

  it('checks month and day keys from the address bar', () => {
    expect(isMonthKey('2026-11')).toBe(true);
    expect(isMonthKey('2026-13')).toBe(false);
    expect(isMonthKey(null)).toBe(false);
    expect(isDayKey('2026-02-29')).toBe(false);
    expect(isDayKey('2028-02-29')).toBe(true);
    expect(isDayKey('nonsense')).toBe(false);
  });

  it('sums each day and counts only unlogged plan items as planned', () => {
    const days = summarizeDays({
      workouts: [{ day: '2026-11-02', status: 'done', name: 'Push' }, { day: '2026-11-28', status: 'active', name: 'Pull' }],
      diary: [{ day: '2026-11-02', nutrients: { kcal: 500, proteinG: 40 } }, { day: '2026-11-02', nutrients: { kcal: 250.4, proteinG: 10 } }],
      plan: [{ day: '2026-11-30' }, { day: '2026-11-30', loggedEntryUid: 'x' }],
      weights: [{ day: '2026-11-02' }],
      measurements: [],
      checkIns: [{ day: '2026-12-01' }],
    });
    const d = days.get('2026-11-02')!;
    expect(d.workouts).toBe(1);
    expect(d.kcal).toBeCloseTo(750.4);
    expect(d.foodEntries).toBe(2);
    expect(d.weighIn).toBe(true);
    expect(days.get('2026-11-28')!.activeWorkout).toBe(true);
    expect(days.get('2026-11-28')!.workouts).toBe(0);
    expect(days.get('2026-11-30')!.plannedLeft).toBe(1);
    expect(days.get('2026-11-30')!.plannedTotal).toBe(2);
    expect(days.has('2026-11-03')).toBe(false);

    expect(dayAriaLabel('2026-11-02', d, '2026-11-28')).toBe('Monday, November 2: 1 workout, food logged, 750 kcal, weigh-in');
    expect(dayAriaLabel('2026-11-03', undefined, '2026-11-03')).toBe('Today, Tuesday, November 3: nothing logged');

    // Padding days from December are not counted in November.
    expect(monthTotals('2026-11', days)).toEqual({ workouts: 1, foodDays: 1, weighIns: 1, checkIns: 0 });
  });
});
