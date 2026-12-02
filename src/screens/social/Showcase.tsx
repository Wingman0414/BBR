import type { UnitSystem } from '../../domain/units';
import { formatDuration } from '../../domain/training';
import { distLabel, distToDisplay, formatLoad } from '../../domain/weights';
import type { FeaturedLift } from '../../domain/showcase';
import type { Showcase as ShowcaseData } from '../../social/profiles';
import { CalendarIcon, FlameIcon, TrainIcon } from '../../components/Icons';
import './social.css';

export function liftValue(f: FeaturedLift, units: UnitSystem): string {
  if (f.kind === 'weight') return `${formatLoad(f.value, units)} heaviest`;
  if (f.kind === 'reps') return `${f.value} reps`;
  if (f.kind === 'time') return formatDuration(f.value * 1000);
  return `${distToDisplay(f.value, units)} ${distLabel(units)}`;
}

/** Big number and its unit for a featured lift tile. */
function liftParts(f: FeaturedLift, units: UnitSystem): { value: string; note: string } {
  if (f.kind === 'weight') {
    const [n, ...rest] = formatLoad(f.value, units).split(' ');
    return { value: `${n} ${rest.join(' ')}`.trim(), note: 'heaviest' };
  }
  if (f.kind === 'reps') return { value: `${f.value}`, note: 'reps' };
  if (f.kind === 'time') return { value: formatDuration(f.value * 1000), note: 'time' };
  return { value: `${distToDisplay(f.value, units)} ${distLabel(units)}`, note: 'distance' };
}

/** SO-02b Training showcase on a profile: stats, focus tags and featured lifts. */
export function Showcase({ data, units }: { data: ShowcaseData; units: UnitSystem }) {
  const { stats, focus, featured } = data;
  if (!stats && !focus.length && !featured.length) return null;
  return (
    <div className="stack" style={{ gap: 16 }}>
      {focus.length > 0 && (
        <ul className="chip-row" aria-label="Training focus">
          {focus.map((t) => <li key={t} className="chip">{t}</li>)}
        </ul>
      )}
      {stats && (
        <div className="stat-tiles" aria-label="Training stats">
          <div className="stat-tile"><TrainIcon /><div className="stat-value">{stats.total}</div><div className="xsmall">Workouts</div></div>
          <div className="stat-tile"><CalendarIcon /><div className="stat-value">{stats.thisMonth}</div><div className="xsmall">This month</div></div>
          <div className="stat-tile"><FlameIcon /><div className="stat-value">{stats.weekStreak} {stats.weekStreak === 1 ? 'wk' : 'wks'}</div><div className="xsmall">Weekly streak</div></div>
        </div>
      )}
      {featured.length > 0 && (
        <section aria-label="Featured lifts">
          <span className="section-label">Featured lifts</span>
          <ul className="lift-tiles">
            {featured.map((f) => {
              const v = liftParts(f, units);
              return (
                <li key={f.exercise} className="lift-tile">
                  <span className="lift-name">{f.exercise}</span>
                  <span className="lift-value">
                    {v.value} <span>{v.note}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
