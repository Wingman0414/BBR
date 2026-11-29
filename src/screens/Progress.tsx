import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProfile, useWeights } from '../data/hooks';
import { addWeight, deleteWeight } from '../data/repo';
import { formatWeight, kgToWeightInput } from '../domain/units';
import { sevenDayAverage, weeklyChange } from '../domain/trend';
import type { WeightLog } from '../data/db';
import { StrengthView } from './train/Strength';
import { WeightChart } from './progress/WeightChart';
import { GoalWeight } from './progress/GoalWeight';
import { Measurements } from './progress/Measurements';
import { Photos } from './progress/Photos';
import { Recover } from './progress/Recover';
import './progress/progress.css';

type View = 'body' | 'photos' | 'strength' | 'recover';
const VIEWS: { key: View; label: string }[] = [
  { key: 'body', label: 'Body' },
  { key: 'photos', label: 'Photos' },
  { key: 'strength', label: 'Strength' },
  { key: 'recover', label: 'Recover' },
];

/** PR-01 Progress: body (weight trend, measurements), photos, strength and recover. */
export function Progress() {
  const profile = useProfile();
  const units = profile?.units ?? 'metric';
  const weights = useWeights() ?? [];
  const [undo, setUndo] = useState<WeightLog | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [params, setParams] = useSearchParams();
  const view: View = VIEWS.some((v) => v.key === params.get('view')) ? (params.get('view') as View) : 'body';
  const setView = (v: View) => setParams(v === 'body' ? {} : { view: v }, { replace: true });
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
        {VIEWS.map((v) => <button key={v.key} type="button" aria-pressed={view === v.key} onClick={() => setView(v.key)}>{v.label}</button>)}
      </div>

      {view === 'strength' ? <StrengthView /> : view === 'photos' ? <Photos /> : view === 'recover' ? <Recover /> : <>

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
        <WeightChart weights={weights} units={units} goalKg={profile?.goalWeightKg ?? null} />
        <p className="xsmall muted">Daily weight moves with water and food; the 7-day average shows the real direction.</p>
      </section>

      {profile && <GoalWeight profile={profile} weights={weights} />}

      <Measurements units={units} />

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
            {[...weights].reverse().slice(0, showAll ? 365 : 7).map((w) => (
              <li key={w.id} className="row" style={{ borderTop: '1px solid var(--surface-raised)', minHeight: 52 }}>
                <span className="muted small" style={{ width: 110 }}>{new Date(`${w.day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                <span className="tabular spacer">{formatWeight(w.kg, units)}</span>
                <button type="button" className="btn btn-ghost" style={{ minHeight: 40, fontSize: '0.875rem' }} onClick={() => remove(w)} aria-label={`Delete weigh-in of ${formatWeight(w.kg, units)}`}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
          {weights.length > 7 && (
            <button type="button" className="btn btn-ghost" style={{ marginTop: 8 }} onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Show fewer' : `Show all ${weights.length}`}
            </button>
          )}
        </section>
      )}
      </>}
    </div>
  );
}
