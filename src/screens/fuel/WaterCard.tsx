import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { addWater, deleteWater } from '../../data/repo';
import { useProfile, useWaterLogs } from '../../data/hooks';
import { formatVolume, waterSizes } from '../../domain/units';
import { waterGoal } from '../../domain/water';
import { ChevronRightIcon, DropIcon, MinusIcon, PlusIcon } from '../../components/Icons';

const SIZE_KEY = 'bbr-water-size';
const savedSize = (): number | null => {
  try {
    const v = Number(localStorage.getItem(SIZE_KEY));
    return v > 0 ? v : null;
  } catch {
    return null;
  }
};

/**
 * Water card for the diary and Home (v0.8s layout, v0.8z sizes): the day's total against the goal, then − / size / +.
 * Plus adds the chosen size; minus takes back the latest drink. The size is a picker and is remembered.
 * The goal links to Goals and targets.
 */
export function WaterCard({ day, progressLabel = 'Water this day' }: { day: string; progressLabel?: string }) {
  const id = useId();
  const profile = useProfile();
  const units = profile?.units ?? 'metric';
  const logs = useWaterLogs(day) ?? [];
  const total = logs.reduce((n, l) => n + l.ml, 0);
  const goal = waterGoal(profile);
  const sizes = waterSizes(units);
  const [chosen, setChosen] = useState<number | null>(savedSize);
  const step = sizes.find((s) => s.ml === chosen) ?? sizes.find((s) => s.label === '8 fl oz' || s.label === '250 ml') ?? sizes[0]!;
  const last = logs.length > 0 ? logs.reduce((a, b) => (b.at > a.at ? b : a)) : undefined;
  return (
    <section className="card water-card" aria-labelledby={id}>
      <span className="meal-ico water-ico"><DropIcon /></span>
      <div className="spacer water-main">
        <div className="row">
          <h3 className="spacer" id={id}>Water</h3>
          <span className="tabular small">
            <b>{formatVolume(total, units)}</b>{' '}
            <Link to="/settings/goals" className="muted water-goal" aria-label={`Goal ${formatVolume(goal, units)}. Change water goal`}>of {formatVolume(goal, units)}</Link>
          </span>
        </div>
        <div className="bar" role="progressbar" aria-label={progressLabel} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={total}>
          <span style={{ width: `${Math.min(100, (total / goal) * 100)}%` }} />
        </div>
      </div>
      <div className="water-step" role="group" aria-label="Log water">
        <button type="button" className="step-btn" disabled={!last} aria-label={last ? `Remove ${formatVolume(last.ml, units)} of water` : 'Nothing to remove'} onClick={() => last?.id !== undefined && void deleteWater(last.id)}>
          <MinusIcon />
        </button>
        <span className="step-amt-wrap">
        <select
          className="step-amt tabular"
          aria-label="Drink size"
          value={step.ml}
          onChange={(e) => {
            const ml = Number(e.target.value);
            setChosen(ml);
            try {
              localStorage.setItem(SIZE_KEY, String(ml));
            } catch {
              /* private mode: the choice lasts until the page closes */
            }
          }}
        >
          {sizes.map((s) => <option key={s.ml} value={s.ml}>{s.label}</option>)}
        </select>
          <ChevronRightIcon className="step-amt-chev" aria-hidden="true" />
        </span>
        <button type="button" className="step-btn" aria-label={`Add ${step.label} of water`} onClick={() => void addWater(step.ml, day)}>
          <PlusIcon />
        </button>
      </div>
    </section>
  );
}
