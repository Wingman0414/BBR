import { useState } from 'react';
import { addWater, deleteWater } from '../../data/repo';
import { useProfile, useWaterLogs } from '../../data/hooks';
import { formatVolume, waterSteps } from '../../domain/units';
import { waterGoal } from '../../domain/water';
import { DropIcon, MinusIcon, PlusIcon } from '../../components/Icons';

/**
 * Water in the food diary (v0.8s layout): the day's total against the goal, then − / amount / +.
 * Plus adds the chosen amount; minus takes back the latest drink. Tapping the amount cycles the size.
 */
export function WaterCard({ day }: { day: string }) {
  const profile = useProfile();
  const units = profile?.units ?? 'metric';
  const logs = useWaterLogs(day) ?? [];
  const total = logs.reduce((n, l) => n + l.ml, 0);
  const goal = waterGoal(profile);
  const steps = waterSteps(units);
  const [i, setI] = useState(0);
  const step = steps[i % steps.length] ?? steps[0]!;
  const last = logs.length > 0 ? logs.reduce((a, b) => (b.at > a.at ? b : a)) : undefined;
  return (
    <section className="card water-card" aria-labelledby="d-water">
      <span className="meal-ico water-ico"><DropIcon /></span>
      <div className="spacer water-main">
        <div className="row">
          <h3 className="spacer" id="d-water">Water</h3>
          <span className="tabular small">
            <b>{formatVolume(total, units)}</b> <span className="muted">of {formatVolume(goal, units)}</span>
          </span>
        </div>
        <div className="bar" role="progressbar" aria-label="Water this day" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={total}>
          <span style={{ width: `${Math.min(100, (total / goal) * 100)}%` }} />
        </div>
      </div>
      <div className="water-step" role="group" aria-label="Log water">
        <button type="button" className="step-btn" disabled={!last} aria-label={last ? `Remove ${formatVolume(last.ml, units)} of water` : 'Nothing to remove'} onClick={() => last?.id !== undefined && void deleteWater(last.id)}>
          <MinusIcon />
        </button>
        <button type="button" className="step-amt tabular" aria-label={`Drink size ${step.label}, tap to change`} onClick={() => setI((n) => (n + 1) % steps.length)}>
          {step.label}
        </button>
        <button type="button" className="step-btn" aria-label={`Add ${step.label} of water`} onClick={() => void addWater(step.ml, day)}>
          <PlusIcon />
        </button>
      </div>
    </section>
  );
}
