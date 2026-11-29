/** Local times for the morning reminder: the next `count` days at HH:MM, skipping a time already past today. */
export function morningTimes(hhmm: string, now: Date, count: number): Date[] {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) return [];
  const [h, min] = [Number(m[1]), Number(m[2])];
  const out: Date[] = [];
  for (let d = 0; out.length < count && d < count + 1; d++) {
    // Built from the calendar date, so daylight-saving changes keep the same clock time.
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h, min, 0, 0);
    if (t.getTime() > now.getTime() + 60_000) out.push(t);
  }
  return out;
}

/** Short label for a notification, e.g. "2 min ago". */
export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
