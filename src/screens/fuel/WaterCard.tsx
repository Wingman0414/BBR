import { addWater, deleteWater } from '../../data/repo';
import { useProfile, useWaterLogs } from '../../data/hooks';
import { formatVolume, waterSteps } from '../../domain/units';
import { waterGoal } from '../../domain/water';

/** Water in the food diary: the day's total against the goal, each drink, and quick adds. */
export function WaterCard({ day }: { day: string }) {
  const profile = useProfile();
  const units = profile?.units ?? 'metric';
  const logs = useWaterLogs(day) ?? [];
  const total = logs.reduce((n, l) => n + l.ml, 0);
  const goal = waterGoal(profile);
  return (
    <section className="card stack" aria-labelledby="d-water">
      <div className="row">
        <span className="card-label spacer" id="d-water">Water</span>
        <span className="tabular small">
          <b>{formatVolume(total, units)}</b> <span className="muted">of {formatVolume(goal, units)}</span>
        </span>
      </div>
      <div className="bar" role="progressbar" aria-label="Water this day" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={total}>
        <span style={{ width: `${Math.min(100, (total / goal) * 100)}%` }} />
      </div>
      {logs.length > 0 && (
        <ul className="list" aria-label="Water logged">
          {logs.map((l) => (
            <li key={l.id} className="row" style={{ padding: '6px 0' }}>
              <span className="spacer small">{formatVolume(l.ml, units)}</span>
              <span className="xsmall muted">{new Date(l.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
              <button type="button" className="icon-btn" aria-label={`Remove ${formatVolume(l.ml, units)} of water`} onClick={() => l.id !== undefined && void deleteWater(l.id)}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        {waterSteps(units).map((w) => (
          <button key={w.ml} type="button" className="btn btn-ghost" onClick={() => void addWater(w.ml, day)} aria-label={`Add ${w.label} of water`}>+{w.label}</button>
        ))}
      </div>
    </section>
  );
}
