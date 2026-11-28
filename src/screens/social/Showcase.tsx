import type { UnitSystem } from '../../domain/units';
import { formatDuration } from '../../domain/training';
import { distLabel, distToDisplay, formatLoad } from '../../domain/weights';
import type { FeaturedLift } from '../../domain/showcase';
import type { Showcase as ShowcaseData } from '../../social/profiles';

export function liftValue(f: FeaturedLift, units: UnitSystem): string {
  if (f.kind === 'weight') return `${formatLoad(f.value, units)} est. 1RM`;
  if (f.kind === 'reps') return `${f.value} reps`;
  if (f.kind === 'time') return formatDuration(f.value * 1000);
  return `${distToDisplay(f.value, units)} ${distLabel(units)}`;
}

/** SO-02b Training showcase on a profile: stats, focus tags and featured lifts. */
export function Showcase({ data, units }: { data: ShowcaseData; units: UnitSystem }) {
  const { stats, focus, featured } = data;
  if (!stats && !focus.length && !featured.length) return null;
  return (
    <div className="stack" style={{ gap: 12 }}>
      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }} aria-label="Training stats">
          <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{stats.total}</div><div className="xsmall muted">Workouts</div></div>
          <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{stats.thisMonth}</div><div className="xsmall muted">This month</div></div>
          <div><div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{stats.weekStreak} {stats.weekStreak === 1 ? 'wk' : 'wks'}</div><div className="xsmall muted">Weekly streak</div></div>
        </div>
      )}
      {focus.length > 0 && (
        <ul className="row" style={{ listStyle: 'none', margin: 0, padding: 0, flexWrap: 'wrap', gap: 6 }} aria-label="Training focus">
          {focus.map((t) => <li key={t} className="tag" style={{ cursor: 'default' }}>{t}</li>)}
        </ul>
      )}
      {featured.length > 0 && (
        <section aria-label="Featured lifts">
          <span className="card-label">Featured lifts</span>
          <ul className="list">
            {featured.map((f) => (
              <li key={f.exercise} className="list-row">
                <span className="spacer" style={{ fontWeight: 500 }}>{f.exercise}</span>
                <span className="small tabular">{liftValue(f, units)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
