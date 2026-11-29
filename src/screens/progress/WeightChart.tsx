import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WeightPoint } from '../../domain/trend';
import { sevenDayAverage } from '../../domain/trend';
import { kgToWeightInput, type UnitSystem } from '../../domain/units';
import { addDays, localDay } from '../../domain/dates';

const RANGES = [
  { key: '1M', days: 30 },
  { key: '3M', days: 91 },
  { key: '6M', days: 182 },
  { key: '1Y', days: 365 },
  { key: 'All', days: Infinity },
] as const;
type RangeKey = (typeof RANGES)[number]['key'];

/** Drawn at the real pixel width so text stays readable on phones and desktops alike. */
const H = 200;
const PAD = { top: 12, right: 12, bottom: 26, left: 44 };
const shortDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** "Nice" tick step for a span, so labels land on round numbers. */
export function niceStep(span: number, count: number): number {
  const raw = span / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
}

/**
 * PR-02 weight chart: daily weigh-ins as dots and the 7-day average as a line, one y-axis.
 * Hover or touch shows the day's numbers. The weigh-in list below the chart is its table view.
 */
export function WeightChart({ weights, units, goalKg = null }: { weights: WeightPoint[]; units: UnitSystem; goalKg?: number | null }) {
  const [range, setRange] = useState<RangeKey>('3M');
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(640);
  // The chart can mount after data loads, so watch the element whenever it appears.
  const observer = useRef<ResizeObserver | null>(null);
  const wrapRef = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el || typeof ResizeObserver === 'undefined') return;
    if (el.clientWidth > 0) setW(el.clientWidth);
    observer.current = new ResizeObserver(([e]) => { if (e && e.contentRect.width > 0) setW(Math.round(e.contentRect.width)); });
    observer.current.observe(el);
  }, []);
  useEffect(() => () => observer.current?.disconnect(), []);
  const unit = units === 'metric' ? 'kg' : 'lb';
  const conv = (kg: number) => kgToWeightInput(kg, units);

  const data = useMemo(() => {
    const days = RANGES.find((r) => r.key === range)!.days;
    const from = Number.isFinite(days) ? addDays(localDay(), -days) : '0000-00-00';
    const trend = sevenDayAverage(weights);
    const byDay = new Map<string, number[]>();
    for (const w of weights) byDay.set(w.day, [...(byDay.get(w.day) ?? []), w.kg]);
    return trend
      .filter((t) => t.day >= from)
      .map((t) => {
        const list = byDay.get(t.day)!;
        return { day: t.day, avg: conv(t.kg), raw: conv(list.reduce((a, b) => a + b, 0) / list.length) };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weights, range, units]);

  if (weights.length < 2) return null;
  const rangeButtons = (
    <div className="segmented" role="group" aria-label="Chart range" style={{ maxWidth: 320 }}>
      {RANGES.map((r) => (
        <button key={r.key} type="button" aria-pressed={range === r.key} onClick={() => { setRange(r.key); setHover(null); }}>{r.key}</button>
      ))}
    </div>
  );
  if (data.length < 2) {
    return (
      <div className="stack" style={{ gap: 8 }}>
        {rangeButtons}
        <p className="small muted">Not enough weigh-ins in this range. Try a longer range.</p>
      </div>
    );
  }

  const values = data.flatMap((d) => [d.raw, d.avg]);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  // Show the goal line when it is near enough not to squash the data.
  const goal = goalKg !== null ? conv(goalKg) : null;
  const margin = Math.max(hi - lo, units === 'metric' ? 5 : 10);
  const showGoal = goal !== null && goal >= lo - margin && goal <= hi + margin;
  if (showGoal) {
    lo = Math.min(lo, goal);
    hi = Math.max(hi, goal);
  }
  const minSpan = units === 'metric' ? 2 : 4;
  if (hi - lo < minSpan) {
    const mid = (hi + lo) / 2;
    lo = mid - minSpan / 2;
    hi = mid + minSpan / 2;
  }
  const step = niceStep(hi - lo, 4);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);

  const t0 = Date.parse(data[0]!.day);
  const t1 = Date.parse(data[data.length - 1]!.day);
  const x = (day: string) => PAD.left + ((Date.parse(day) - t0) / Math.max(1, t1 - t0)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(d.day).toFixed(1)},${y(d.avg).toFixed(1)}`).join('');

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < data.length; i++) if (Math.abs(x(data[i]!.day) - px) < Math.abs(x(data[best]!.day) - px)) best = i;
    setHover(best);
  };
  const h = hover !== null ? data[hover] : undefined;
  const first = data[0]!;
  const last = data[data.length - 1]!;
  const delta = Math.round((last.avg - first.avg) * 10) / 10;

  return (
    <div className="stack" style={{ gap: 8 }}>
      {rangeButtons}
      <div className="chart-wrap" ref={wrapRef}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="chart"
          role="img"
          aria-label={`Weight from ${shortDate(first.day)} to ${shortDate(last.day)}: 7-day average went from ${first.avg} to ${last.avg} ${unit} (${delta > 0 ? '+' : ''}${delta} ${unit}).`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="chart-grid" />
              <text x={PAD.left - 8} y={y(t)} className="chart-tick" textAnchor="end" dominantBaseline="middle">{t}</text>
            </g>
          ))}
          <text x={PAD.left} y={H - 6} className="chart-tick">{shortDate(first.day)}</text>
          <text x={W - PAD.right} y={H - 6} className="chart-tick" textAnchor="end">{shortDate(last.day)}</text>
          {showGoal && (
            <g>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(goal)} y2={y(goal)} className="chart-goal" />
              <text x={W - PAD.right} y={y(goal) - 5} className="chart-tick" textAnchor="end">Goal {goal}</text>
            </g>
          )}
          {data.map((d) => (
            <circle key={d.day} cx={x(d.day)} cy={y(d.raw)} r={3.5} className="chart-dot" />
          ))}
          <path d={line} className="chart-line" />
          {h && (
            <g>
              <line x1={x(h.day)} x2={x(h.day)} y1={PAD.top} y2={H - PAD.bottom} className="chart-cross" />
              <circle cx={x(h.day)} cy={y(h.avg)} r={5} className="chart-focus" />
            </g>
          )}
        </svg>
        {h && (
          <div className="chart-tip" style={{ left: `${(x(h.day) / W) * 100}%` }} role="status">
            <b>{shortDate(h.day)}</b>
            <span>Weigh-in {h.raw} {unit}</span>
            <span>7-day avg {h.avg} {unit}</span>
          </div>
        )}
      </div>
      <div className="row xsmall muted" style={{ flexWrap: 'wrap', gap: 12 }}>
        <span><span className="key-dot" aria-hidden="true" /> Daily weigh-in</span>
        <span><span className="key-line" aria-hidden="true" /> 7-day average</span>
        {goal !== null && !showGoal && <span>Goal {goal} {unit} is off this chart</span>}
        <span className="spacer" />
        <span>{delta === 0 ? 'No change' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} ${unit}`} over this range</span>
      </div>
    </div>
  );
}
