import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ExerciseKind } from '../../domain/exercises';
import type { ExerciseSessionPoint } from '../../domain/training';
import type { UnitSystem } from '../../domain/units';
import { clock, distLabel, distToDisplay, formatSet, toDisplay, unitLabel } from '../../domain/weights';
import { niceStep } from '../progress/WeightChart';
import '../progress/progress.css';

type MetricKey = 'e1rm' | 'best' | 'volume' | 'mostReps' | 'totalReps' | 'time' | 'distance';
interface Metric {
  key: MetricKey;
  label: string;
  value: (p: ExerciseSessionPoint) => number;
  /** Value as text in the user's units. */
  text: (v: number) => string;
}

function metricsFor(kind: ExerciseKind, units: UnitSystem): Metric[] {
  const u = unitLabel(units);
  const w = (kg: number) => toDisplay(kg, units) ?? 0;
  const load = (v: number) => `${Math.round(v * 10) / 10} ${u}`;
  if (kind === 'weight') {
    return [
      { key: 'e1rm', label: 'Est. 1RM', value: (p) => w(p.e1rm), text: load },
      { key: 'best', label: 'Best set', value: (p) => w(p.bestSet.weightKg), text: load },
      { key: 'volume', label: 'Volume', value: (p) => Math.round(w(p.volumeKg)), text: (v) => `${Math.round(v).toLocaleString('en-US')} ${u}` },
    ];
  }
  if (kind === 'reps') {
    return [
      { key: 'mostReps', label: 'Most reps', value: (p) => p.mostReps, text: (v) => `${v} reps` },
      { key: 'totalReps', label: 'Total reps', value: (p) => p.totalReps, text: (v) => `${v} reps` },
    ];
  }
  if (kind === 'distance') return [{ key: 'distance', label: 'Longest distance', value: (p) => distToDisplay(p.longestM, units) ?? 0, text: (v) => `${v} ${distLabel(units)}` }];
  return [{ key: 'time', label: 'Longest set', value: (p) => p.longestSec, text: (v) => clock(v) }];
}

const RANGES = [
  { key: '3M', days: 91 },
  { key: '6M', days: 182 },
  { key: '1Y', days: 365 },
  { key: 'All', days: Infinity },
] as const;
type RangeKey = (typeof RANGES)[number]['key'];

const H = 200;
const PAD = { top: 12, right: 12, bottom: 26, left: 52 };
const shortDate = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/**
 * Per-exercise progress chart: one dot per session, joined by a line, for the chosen metric.
 * Hover or touch shows the session. The History list below is its table view.
 */
export function LiftChart({ points, kind, units }: { points: ExerciseSessionPoint[]; kind: ExerciseKind; units: UnitSystem }) {
  const metrics = metricsFor(kind, units);
  const [metricKey, setMetricKey] = useState<MetricKey>(metrics[0]!.key);
  const metric = metrics.find((m) => m.key === metricKey) ?? metrics[0]!;
  const [range, setRange] = useState<RangeKey>('All');
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(640);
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

  const data = useMemo(() => {
    const days = RANGES.find((r) => r.key === range)!.days;
    const from = Number.isFinite(days) ? Date.now() - days * 86_400_000 : -Infinity;
    // Sessions with nothing to plot for this metric (e.g. only sets over 12 reps for 1RM) are skipped.
    return points.filter((p) => p.at >= from).map((p) => ({ p, v: metric.value(p) })).filter((d) => d.v > 0);
  }, [points, range, metric]);

  const controls = (
    <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
      {metrics.length > 1 && (
        <div className="segmented lift-metrics" role="group" aria-label="Chart metric">
          {metrics.map((m) => (
            <button key={m.key} type="button" aria-pressed={m.key === metric.key} onClick={() => { setMetricKey(m.key); setHover(null); }}>{m.label}</button>
          ))}
        </div>
      )}
      <div className="segmented" role="group" aria-label="Chart range" style={{ maxWidth: 260 }}>
        {RANGES.map((r) => (
          <button key={r.key} type="button" aria-pressed={range === r.key} onClick={() => { setRange(r.key); setHover(null); }}>{r.key}</button>
        ))}
      </div>
    </div>
  );

  if (data.length < 2) {
    return (
      <div className="stack" style={{ gap: 8 }}>
        {controls}
        <p className="small muted">{points.length < 2 ? 'Log this exercise in two workouts to see a chart.' : 'Not enough sessions in this range for this chart. Try another range or metric.'}</p>
      </div>
    );
  }

  const values = data.map((d) => d.v);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < 1) { lo -= 1; hi += 1; }
  const step = niceStep(hi - lo, 4);
  lo = Math.max(0, Math.floor(lo / step) * step);
  hi = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);

  const t0 = data[0]!.p.at;
  const t1 = data[data.length - 1]!.p.at;
  const x = (t: number) => PAD.left + ((t - t0) / Math.max(1, t1 - t0)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(d.p.at).toFixed(1)},${y(d.v).toFixed(1)}`).join('');

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < data.length; i++) if (Math.abs(x(data[i]!.p.at) - px) < Math.abs(x(data[best]!.p.at) - px)) best = i;
    setHover(best);
  };
  const h = hover !== null ? data[hover] : undefined;
  const first = data[0]!;
  const last = data[data.length - 1]!;
  const peak = Math.max(...values);
  const change = last.v - first.v;
  const changeText = Math.abs(change) < 1e-9 ? 'No change' : `${change > 0 ? '+' : '−'}${metric.text(Math.abs(change))}`;

  return (
    <div className="stack" style={{ gap: 8 }}>
      {controls}
      <div className="chart-wrap" ref={wrapRef}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="chart"
          role="img"
          aria-label={`${metric.label} from ${shortDate(first.p.at)} to ${shortDate(last.p.at)}: went from ${metric.text(first.v)} to ${metric.text(last.v)}, best ${metric.text(peak)}.`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="chart-grid" />
              <text x={PAD.left - 8} y={y(t)} className="chart-tick" textAnchor="end" dominantBaseline="middle">{metric.key === 'time' ? clock(t) : t.toLocaleString('en-US')}</text>
            </g>
          ))}
          <text x={PAD.left} y={H - 6} className="chart-tick">{shortDate(first.p.at)}</text>
          <text x={W - PAD.right} y={H - 6} className="chart-tick" textAnchor="end">{shortDate(last.p.at)}</text>
          <path d={line} className="chart-line" />
          {data.map((d) => (
            <circle key={d.p.at} cx={x(d.p.at)} cy={y(d.v)} r={3.5} className="chart-dot" />
          ))}
          {h && (
            <g>
              <line x1={x(h.p.at)} x2={x(h.p.at)} y1={PAD.top} y2={H - PAD.bottom} className="chart-cross" />
              <circle cx={x(h.p.at)} cy={y(h.v)} r={5} className="chart-focus" />
            </g>
          )}
        </svg>
        {h && (
          <div className="chart-tip" style={{ left: `${(x(h.p.at) / W) * 100}%` }} role="status">
            <b>{shortDate(h.p.at)}</b>
            <span>{metric.label} {metric.text(h.v)}</span>
            {kind === 'weight' && metric.key !== 'best' && <span>Best set {formatSet(h.p.bestSet, 'weight', units)}</span>}
          </div>
        )}
      </div>
      <div className="row xsmall muted" style={{ flexWrap: 'wrap', gap: 12 }}>
        <span>Best {metric.text(peak)}</span>
        <span className="spacer" />
        <span>{changeText} over this range</span>
      </div>
      {metric.key === 'e1rm' && <p className="xsmall muted">Estimated 1RM uses the Epley formula on sets of 12 reps or fewer. It's an estimate, not a tested max.</p>}
      {metric.key === 'best' && <p className="xsmall muted">Heaviest working set each session.</p>}
      {metric.key === 'volume' && <p className="xsmall muted">Weight × reps over working sets. Warm-ups don't count.</p>}
    </div>
  );
}
