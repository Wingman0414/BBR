export interface WeightPoint {
  day: string; // YYYY-MM-DD
  kg: number;
}

/**
 * Trailing 7-day average of daily weigh-ins (multiple entries on a day are averaged first).
 * Returns one point per day that has an entry, oldest first.
 */
export function sevenDayAverage(points: WeightPoint[]): WeightPoint[] {
  const byDay = new Map<string, number[]>();
  for (const p of points) {
    const list = byDay.get(p.day) ?? [];
    list.push(p.kg);
    byDay.set(p.day, list);
  }
  const days = [...byDay.keys()].sort();
  const daily = days.map((day) => {
    const list = byDay.get(day)!;
    return { day, kg: list.reduce((a, b) => a + b, 0) / list.length };
  });
  return daily.map((p) => {
    const end = Date.parse(p.day);
    const window = daily.filter((q) => {
      const t = Date.parse(q.day);
      return t <= end && end - t < 7 * 864e5;
    });
    return { day: p.day, kg: window.reduce((a, b) => a + b.kg, 0) / window.length };
  });
}

/** Average weekly change of the 7-day trend over the last `weeks` weeks, in kg (negative = loss). */
export function weeklyChange(points: WeightPoint[], weeks = 4): number | null {
  // Only compare averages with a full 7-day window, so both ends lag by the same amount.
  const all = sevenDayAverage(points);
  if (all.length === 0) return null;
  const firstFull = Date.parse(all[0]!.day) + 6 * 864e5;
  const trend = all.filter((p) => Date.parse(p.day) >= firstFull);
  if (trend.length < 2) return null;
  const last = trend[trend.length - 1]!;
  const cutoff = Date.parse(last.day) - weeks * 7 * 864e5;
  const first = trend.find((p) => Date.parse(p.day) >= cutoff)!;
  const spanDays = (Date.parse(last.day) - Date.parse(first.day)) / 864e5;
  if (spanDays < 7) return null;
  return ((last.kg - first.kg) / spanDays) * 7;
}
