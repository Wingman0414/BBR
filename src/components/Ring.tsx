import { useId, type ReactNode } from 'react';
import './Ring.css';

interface RingProps {
  value: number;
  max: number;
  /** Accessible name of the progress, e.g. "Calories". */
  label: string;
  /** What shows in the middle. */
  children: ReactNode;
  size?: number;
}

/** A glowing progress ring (v0.8l glow look). Full at max; over max stays full. */
export function Ring({ value, max, label, children, size = 144 }: RingProps) {
  const id = useId().replace(/:/g, '');
  const r = 50;
  const c = 2 * Math.PI * r;
  const frac = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className="ring" style={{ width: size, height: size }} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(value)}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id={`rg-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--accent)" />
            <stop offset="1" stopColor="var(--accent-2, var(--info))" />
          </linearGradient>
        </defs>
        <circle className="ring-track" cx="60" cy="60" r={r} />
        {frac > 0 && (
          <circle className="ring-value" cx="60" cy="60" r={r} stroke={`url(#rg-${id})`} strokeDasharray={`${(c * frac).toFixed(1)} ${c.toFixed(1)}`} />
        )}
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}
