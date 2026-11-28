import { sevenDayAverage, weeklyChange } from './trend';

describe('sevenDayAverage', () => {
  it('averages same-day entries, then a trailing 7-day window', () => {
    const t = sevenDayAverage([
      { day: '2026-11-01', kg: 80 },
      { day: '2026-11-01', kg: 82 },
      { day: '2026-11-03', kg: 80 },
      { day: '2026-11-09', kg: 78 },
    ]);
    expect(t.map((p) => p.day)).toEqual(['2026-11-01', '2026-11-03', '2026-11-09']);
    expect(t[0]!.kg).toBe(81);
    expect(t[1]!.kg).toBe(80.5);
    // 11-09 window covers 11-03 to 11-09 only.
    expect(t[2]!.kg).toBe(79);
  });
  it('is empty without data', () => {
    expect(sevenDayAverage([])).toEqual([]);
  });
});

describe('weeklyChange', () => {
  it('needs at least two weeks of data', () => {
    expect(weeklyChange([{ day: '2026-11-01', kg: 80 }, { day: '2026-11-03', kg: 79.8 }])).toBeNull();
  });
  it('reports loss as a negative number per week', () => {
    const points = Array.from({ length: 29 }, (_, i) => ({
      day: new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10),
      kg: 85 - i * (0.5 / 7),
    }));
    expect(weeklyChange(points)!).toBeCloseTo(-0.5, 1);
  });
});
