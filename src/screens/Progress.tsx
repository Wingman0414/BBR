import { useState } from 'react';
import { useProfile, useWeights } from '../data/hooks';
import { addWeight, deleteWeight } from '../data/repo';
import { formatWeight, kgToWeightInput } from '../domain/units';
import { sevenDayAverage, weeklyChange } from '../domain/trend';
import type { WeightLog } from '../data/db';
import { StrengthView } from './train/Strength';

/** PR-01 (reduced for v0.1): weight log with a smoothed trend. Charts, measurements and photos arrive in v0.5. */
export function Progress() {
  const profile = useProfile();
  const units = profile?.units ?? 'metric';
  const weights = useWeights() ?? [];
  const [undo, setUndo] = useState<WeightLog | null>(null);
  const [view, setView] = useState<'body' | 'strength'>('body');
  const trend = sevenDayAverage(weights);
  const latest = trend[trend.length - 1];
  const change = weeklyChange(weights);
  const unit = units === 'metric' ? 'kg' : 'lb';

  const remove = async (w: WeightLog) => {
    if (w.id === undefined) return;
    await deleteWeight(w.id);
    setUndo(w);
    window.setTimeout(() => setUndo((u) => (u === w ? null : u)), 8000);
  };

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <div className="segmented" role="group" aria-label="Progress views">
        <button type="button" aria-pressed={view === 'body'} onClick={() => setView('body')}>Body</button>
        <button type="button" aria-pressed={view === 'strength'} onClick={() => setView('strength')}>Strength</button>
        <button type="button" disabled title="Arrives in v0.5">Recover</button>
      </div>

      {view === 'strength' ? <StrengthView /> : <>

      <section className="card stack" aria-labelledby="p-trend">
        <span className="card-label" id="p-trend">Weight, 7-day average</span>
        {latest ? (
          <div className="row" style={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
            <span className="big-number">{formatWeight(latest.kg, units)}</span>
            <span className="spacer" />
            <span className="small muted">
              {change === null
                ? 'Weekly change shows after 2 weeks of weigh-ins.'
                : `${change > 0 ? '+' : change < 0 ? '−' : ''}${kgToWeightInput(Math.abs(change), units)} ${unit} a week`}
            </span>
          </div>
        ) : (
          <p className="muted small">No weigh-ins yet. Use + Log, Body weight.</p>
        )}
        <p className="xsmall muted">Daily weight moves with water and food; the 7-day average shows the real direction.</p>
      </section>

      {undo && (
        <div role="status" className="card row">
          <span className="spacer">Weigh-in deleted.</span>
          <button type="button" className="btn btn-ghost" onClick={async () => { await addWeight(undo.kg, undo.day, undo.note); setUndo(null); }}>Undo</button>
        </div>
      )}

      {weights.length > 0 && (
        <section className="card" aria-labelledby="p-log">
          <h2 id="p-log" style={{ fontSize: '1.125rem', marginBottom: 8 }}>Weigh-ins</h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {[...weights].reverse().slice(0, 30).map((w) => (
              <li key={w.id} className="row" style={{ borderTop: '1px solid var(--surface-raised)', minHeight: 52 }}>
                <span className="muted small" style={{ width: 110 }}>{new Date(`${w.day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                <span className="tabular spacer">{formatWeight(w.kg, units)}</span>
                <button type="button" className="btn btn-ghost" style={{ minHeight: 40, fontSize: '0.875rem' }} onClick={() => remove(w)} aria-label={`Delete weigh-in of ${formatWeight(w.kg, units)}`}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      </>}
    </div>
  );
}
