import { useState } from 'react';
import type { Profile } from '../../data/db';
import { setGoalWeight } from '../../data/repo';
import { localDay } from '../../domain/dates';
import { goalProblem, projectGoal } from '../../domain/goal';
import type { WeightPoint } from '../../domain/trend';
import { formatWeight, kgToWeightInput, weightInputToKg } from '../../domain/units';
import { NumberInput } from '../../components/NumberInput';
import { Estimate } from '../../components/Estimate';

const longDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** PR-06 Goal weight with a trend-based projection. */
export function GoalWeight({ profile, weights }: { profile: Profile; weights: WeightPoint[] }) {
  const units = profile.units;
  const unit = units === 'metric' ? 'kg' : 'lb';
  const goal = profile.goalWeightKg ?? null;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState<number | undefined>(goal ? kgToWeightInput(goal, units) : undefined);
  const [error, setError] = useState('');
  const w = (kg: number) => formatWeight(Math.abs(kg), units);
  const perWeek = (kg: number) => `${kg > 0 ? '+' : '−'}${kgToWeightInput(Math.abs(kg), units)} ${unit} a week`;

  const save = async () => {
    if (value === undefined) return setError('Enter a goal weight.');
    const kg = weightInputToKg(value, units);
    const problem = goalProblem(kg, profile.heightCm);
    if (problem) return setError(problem);
    await setGoalWeight(Math.round(kg * 100) / 100);
    setEditing(false);
    setError('');
  };

  if (editing || goal === null) {
    return (
      <section className="card stack" aria-labelledby="p-goal">
        <span className="card-label" id="p-goal">Goal weight</span>
        {!editing && goal === null ? (
          <>
            <p className="small muted">Set a goal weight to see how far there is to go and, from your trend, roughly when you could get there.</p>
            <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setEditing(true)}>Set goal weight</button>
          </>
        ) : (
          <>
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <label className="field" style={{ width: 160 }}>
                <span>Goal ({unit})</span>
                <NumberInput className="input" value={value} onValue={setValue} aria-label={`Goal weight in ${unit}`} />
              </label>
              <button type="button" className="btn" onClick={() => void save()}>Save</button>
              <button type="button" className="btn btn-ghost" onClick={() => { setEditing(false); setError(''); }}>Cancel</button>
            </div>
            {error && <p role="alert" className="small" style={{ color: 'var(--critical)' }}>{error}</p>}
            {goal !== null && (
              <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-start', minHeight: 36, fontSize: '0.875rem' }} onClick={async () => { await setGoalWeight(null); setEditing(false); }}>
                Remove goal
              </button>
            )}
          </>
        )}
      </section>
    );
  }

  const p = projectGoal(weights, goal, localDay());
  return (
    <section className="card stack" aria-labelledby="p-goal">
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <span className="card-label spacer" id="p-goal">Goal weight</span>
        <button type="button" className="btn btn-ghost" style={{ minHeight: 36, fontSize: '0.875rem' }} onClick={() => { setValue(kgToWeightInput(goal, units)); setEditing(true); }}>Change</button>
      </div>
      <div className="row" style={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
        <span className="big-number">{formatWeight(goal, units)}</span>
        <span className="spacer" />
        {p.kind !== 'no-data' && (
          <span className="small muted">{p.kind === 'reached' ? 'At your goal' : `${w(p.toGoKg)} to ${p.toGoKg < 0 ? 'lose' : 'gain'}`}</span>
        )}
      </div>
      {p.kind === 'no-data' && <p className="small muted">Log your weight to see progress toward it.</p>}
      {p.kind === 'reached' && <p className="small">Your 7-day average is within {w(0.5)} of your goal. Holding steady from here is the next goal.</p>}
      {p.kind === 'no-trend' && <p className="small muted">A projection shows after 2 weeks of weigh-ins.</p>}
      {p.kind === 'not-toward' && (
        <p className="small">Your trend is {Math.abs(p.perWeekKg) < 0.05 ? 'holding steady' : `${perWeek(p.perWeekKg)}, away from your goal`}, so there's no date to show yet. Day-to-day changes are normal; the trend over a few weeks is what counts.</p>
      )}
      {p.kind === 'too-far' && <p className="small">At your current trend ({perWeek(p.perWeekKg)}), it would take more than 2 years.</p>}
      {p.kind === 'eta' && (
        <>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <p className="small spacer">
              At your current trend ({perWeek(p.perWeekKg)}), around <b>{longDate(p.date)}</b>.
            </p>
            <Estimate
              method={[
                'Uses how your 7-day average changed over the last 4 weeks, assumed to carry on at the same pace.',
                'Real progress is rarely a straight line, so treat the date as a rough guide.',
                'It updates as you log your weight.',
              ]}
            />
          </div>
          {p.fasterThanSafe && (
            <p className="small notice" role="note">
              That pace is faster than the {p.perWeekKg < 0 ? '1% of body weight a week loss' : '0.5% of body weight a week gain'} BBR plans for. Slower is usually easier to keep up; if you're unsure, check with a health professional.
            </p>
          )}
        </>
      )}
    </section>
  );
}
