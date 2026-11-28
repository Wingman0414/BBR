import { localDay, weekDays } from './dates';

describe('dates', () => {
  it('formats local days', () => {
    expect(localDay(new Date(2026, 10, 5))).toBe('2026-11-05');
  });
  it('returns a Monday-first week', () => {
    const days = weekDays(new Date(2026, 10, 28)); // Saturday
    expect(days).toHaveLength(7);
    expect(localDay(days[0]!)).toBe('2026-11-23');
    expect(localDay(days[6]!)).toBe('2026-11-29');
  });
});
