import { Link } from 'react-router-dom';
import { useProfile, useWaterToday, useWeights } from '../data/hooks';
import { addWater, undoLastWater } from '../data/repo';
import { formatLongDate, localDay, weekDays } from '../domain/dates';
import { formatVolume, formatWeight } from '../domain/units';
import { sevenDayAverage } from '../domain/trend';

function MacroBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="tabular" style={{ fontWeight: 600 }}>{value} g</div>
      <div className="xsmall muted">{label}</div>
    </div>
  );
}

/** HM-01. Cards for features not built yet say when they arrive instead of showing fake data. */
export function Home() {
  const profile = useProfile();
  const waterMl = useWaterToday() ?? 0;
  const weights = useWeights() ?? [];
  const today = new Date();
  const todayKey = localDay(today);
  const units = profile?.units ?? 'metric';
  const targets = profile?.targets;
  const waterTarget = targets?.waterMl ?? 2500;
  const trend = sevenDayAverage(weights);
  const latestTrend = trend[trend.length - 1];

  return (
    <div className="stack home" style={{ gap: 16 }}>
      <p className="muted">{formatLongDate(today)}</p>

      <nav aria-label="This week" style={{ maxWidth: 560 }}>
        <ol className="week-strip" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center' }}>
          {weekDays(today).map((d) => {
            const isToday = localDay(d) === todayKey;
            return (
              <li key={d.toISOString()}>
                <Link
                  to="/calendar"
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={d.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}
                  style={{ display: 'block', padding: '6px 0', borderRadius: 10, textDecoration: 'none', color: isToday ? 'var(--on-accent)' : 'var(--text-secondary)', background: isToday ? 'var(--accent)' : 'transparent', fontSize: '0.75rem' }}
                >
                  {d.toLocaleDateString('en-US', { weekday: 'narrow' })}
                  <b className="num" style={{ display: 'block', fontSize: '1rem', color: isToday ? 'var(--on-accent)' : 'var(--text)' }}>{d.getDate()}</b>
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>

      {profile && !profile.onboardingComplete && (
        <div className="card stack" style={{ borderColor: 'var(--accent)' }}>
          <h2 style={{ fontSize: '1.125rem' }}>Finish setting up</h2>
          <p className="small muted">Add your height, weight and goal to get calorie, protein and water targets.</p>
          <Link className="btn" to="/onboarding">Set my targets</Link>
        </div>
      )}

      <div className="home-grid" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))' }}>
        <section className="card stack" aria-labelledby="h-workout">
          <span className="card-label" id="h-workout">Planned workout</span>
          <p className="small muted">Routines and the workout logger arrive in the next release (v0.2).</p>
        </section>

        <section className="card stack" aria-labelledby="h-fuel">
          <div className="row">
            <span className="card-label" id="h-fuel">Fuel targets</span>
            <span className="spacer" />
            {targets && <span className="tag">Confirmed by you</span>}
          </div>
          {targets ? (
            <>
              <div className="row" style={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
                <span className="big-number">{targets.trainingDay.kcal.toLocaleString('en-US')}</span>
                <span className="muted small">kcal training day · {targets.restDay.kcal.toLocaleString('en-US')} rest day</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                <MacroBar label="Protein" value={targets.trainingDay.proteinG} />
                <MacroBar label="Carbs" value={targets.trainingDay.carbsG} />
                <MacroBar label="Fat" value={targets.trainingDay.fatG} />
                <MacroBar label="Fiber" value={targets.trainingDay.fiberG} />
              </div>
              <p className="xsmall muted">Food logging arrives in v0.3; then this card shows what is left today.</p>
            </>
          ) : (
            <p className="small muted">No targets yet.</p>
          )}
        </section>

        <section className="card stack" aria-labelledby="h-water">
          <div className="row">
            <div>
              <span className="card-label" id="h-water">Water</span>
              <div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>
                {formatVolume(waterMl, units)} <span className="muted small">of {formatVolume(waterTarget, units)}</span>
              </div>
            </div>
            <span className="spacer" />
            <button type="button" className="btn btn-ghost" onClick={() => addWater(250)} aria-label={`Add 250 ml of water. Today ${waterMl} ml.`}>+250 ml</button>
          </div>
          <div className="bar" role="progressbar" aria-label="Water today" aria-valuemin={0} aria-valuemax={waterTarget} aria-valuenow={waterMl}>
            <span style={{ width: `${Math.min(100, (waterMl / waterTarget) * 100)}%` }} />
          </div>
          {waterMl > 0 && (
            <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-start', minHeight: 36, fontSize: '0.875rem' }} onClick={() => undoLastWater()}>
              Undo last
            </button>
          )}
        </section>

        <section className="card stack" aria-labelledby="h-weight">
          <span className="card-label" id="h-weight">Weight, 7-day average</span>
          {latestTrend ? (
            <>
              <span className="num" style={{ fontSize: '1.5rem', fontWeight: 600 }}>{formatWeight(latestTrend.kg, units)}</span>
              <Link to="/progress" className="small">See trend</Link>
            </>
          ) : (
            <p className="small muted">Log your weight from + Log to start a trend.</p>
          )}
        </section>

        <section className="card stack" aria-labelledby="h-ready">
          <span className="card-label" id="h-ready">Readiness</span>
          <p className="small muted">Daily check-ins and the readiness estimate arrive in v0.5.</p>
        </section>
      </div>
    </div>
  );
}
