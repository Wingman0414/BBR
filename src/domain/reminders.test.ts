import { morningTimes, timeAgo } from './reminders';

describe('morningTimes', () => {
  it('starts tomorrow when today’s time has passed', () => {
    const now = new Date(2026, 10, 28, 9, 0);
    const t = morningTimes('07:00', now, 3);
    expect(t.map((d) => [d.getDate(), d.getHours(), d.getMinutes()])).toEqual([[29, 7, 0], [30, 7, 0], [1, 7, 0]]);
  });
  it('includes today when the time is still ahead', () => {
    const now = new Date(2026, 10, 28, 6, 0);
    expect(morningTimes('06:30', now, 2).map((d) => d.getDate())).toEqual([28, 29]);
  });
  it('rejects malformed times', () => {
    expect(morningTimes('7am', new Date(), 3)).toEqual([]);
    expect(morningTimes('24:00', new Date(), 3)).toEqual([]);
  });
});

describe('timeAgo', () => {
  const now = Date.parse('2026-11-28T12:00:00Z');
  it('rounds to friendly units', () => {
    expect(timeAgo('2026-11-28T11:59:30Z', now)).toBe('just now');
    expect(timeAgo('2026-11-28T11:55:00Z', now)).toBe('5 min ago');
    expect(timeAgo('2026-11-28T09:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2026-11-27T11:00:00Z', now)).toBe('yesterday');
    expect(timeAgo('2026-11-24T12:00:00Z', now)).toBe('4 days ago');
  });
});
