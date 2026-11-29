import { daysLabel, hasPlan, nextInRotation, nextPlanned, planForDay, weekdayOf, weekPlan } from './schedule';

const r = (id: number, days?: number[], createdAt = id) => ({ id, name: `R${id}`, createdAt, days });

describe('weekly plan', () => {
  it('numbers weekdays from Monday', () => {
    expect(weekdayOf('2026-11-30')).toBe(0); // Monday
    expect(weekdayOf('2026-11-29')).toBe(6); // Sunday
  });

  it('shows the routine planned for the day, rest on other days', () => {
    const routines = [r(1, [0, 3]), r(2, [1])];
    expect(planForDay(routines, '2026-11-30')).toMatchObject({ kind: 'planned', routine: { id: 1 } });
    expect(planForDay(routines, '2026-12-03')).toMatchObject({ kind: 'planned', routine: { id: 1 } });
    expect(planForDay(routines, '2026-12-01')).toMatchObject({ kind: 'planned', routine: { id: 2 } });
    expect(planForDay(routines, '2026-12-02')).toEqual({ kind: 'rest', weekday: 2 });
  });

  it('falls back to the rotation with no plan', () => {
    const routines = [r(1), r(2, [])];
    expect(hasPlan(routines)).toBe(false);
    const lastDone = new Map([[1, 500]]);
    expect(planForDay(routines, '2026-11-30', lastDone)).toMatchObject({ kind: 'rotation', routine: { id: 2 } });
    expect(nextInRotation([], lastDone)).toBeUndefined();
    expect(planForDay([], '2026-11-30')).toEqual({ kind: 'none' });
  });

  it('keeps one routine per day, the oldest if two clash', () => {
    const routines = [r(2, [0], 20), r(1, [0], 10)];
    expect(weekPlan(routines)).toEqual([1, null, null, null, null, null, null]);
  });

  it('labels planned days in order', () => {
    expect(daysLabel([3, 0])).toBe('Mon, Thu');
    expect(daysLabel(undefined)).toBe('');
  });
});

describe('next planned day', () => {
  it('finds the next routine after a rest day, wrapping the week', () => {
    const routines = [r(1, [0]), r(2, [4])];
    expect(nextPlanned(routines, '2026-12-03')).toMatchObject({ routine: { id: 2 }, inDays: 1, weekday: 4 }); // Thu -> Fri
    expect(nextPlanned(routines, '2026-12-05')).toMatchObject({ routine: { id: 1 }, inDays: 2, weekday: 0 }); // Sat -> Mon
    expect(nextPlanned([r(1)], '2026-12-05')).toBeUndefined();
  });
});
