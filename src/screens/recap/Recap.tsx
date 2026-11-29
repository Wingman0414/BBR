import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { useExercises, useProfile } from '../../data/hooks';
import { addDays, localDay } from '../../domain/dates';
import { recapWeekForHome, weekRangeLabel, weekStartOf, weeklyRecap, type WeeklyRecap } from '../../domain/recap';
import { formatDuration } from '../../domain/training';
import type { UnitSystem } from '../../domain/units';
import { formatVolumeLoad, recordText } from '../train/History';
import { ShareWorkout } from '../social/ShareWorkout';
import { buildSharedRecap, recapPostUid, type SharedRecap } from '../../domain/share';

/** Loads what a week's recap needs from this device. undefined while loading. */
function useWeeklyRecap(weekStart: string): WeeklyRecap | undefined {
  const exercises = useExercises();
  const data = useLiveQuery(async () => {
    const [workouts, diary] = await Promise.all([
      db.workouts.where('status').equals('done').toArray(),
      db.diary.where('day').between(weekStart, addDays(weekStart, 6), true, true).toArray(),
    ]);
    return { workouts, diary };
  }, [weekStart]);
  if (!data || !exercises) return undefined;
  const kinds = Object.fromEntries(exercises.map((x) => [x.id, x.kind]));
  return weeklyRecap(weekStart, data.workouts, data.diary.map((e) => ({ day: e.day, kcal: e.nutrients.kcal })), kinds);
}

function change(now: number, before: number, fmt: (n: number) => string): string | null {
  if (!before && !now) return null;
  if (now === before) return 'Same as last week';
  return `${now > before ? '+' : '−'}${fmt(Math.abs(now - before))} vs last week`;
}

function Stats({ r, units }: { r: WeeklyRecap; units: UnitSystem }) {
  const stat = (value: string, label: string, sub?: string | null) => (
    <div>
      <div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>{value}</div>
      <div className="xsmall muted">{label}</div>
      {sub && <div className="xsmall muted">{sub}</div>}
    </div>
  );
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 12 }}>
      {stat(String(r.workouts), r.workouts === 1 ? 'Workout' : 'Workouts', change(r.workouts, r.previous.workouts, String))}
      {stat(formatVolumeLoad(r.volumeKg, units), 'Volume', change(r.volumeKg, r.previous.volumeKg, (n) => formatVolumeLoad(n, units)))}
      {stat(String(r.records.length), r.records.length === 1 ? 'Personal record' : 'Personal records')}
      {stat(r.avgKcal === null ? '—' : r.avgKcal.toLocaleString('en-US'), 'Average kcal a day', r.foodDays ? `${r.foodDays} day${r.foodDays === 1 ? '' : 's'} logged` : 'No food logged')}
    </div>
  );
}

/** HM-06 Home card: on Sunday the week so far, on Monday the week that just ended. */
export function WeeklyRecapCard({ today = new Date() }: { today?: Date }) {
  const which = recapWeekForHome(today);
  const units = useProfile()?.units ?? 'metric';
  const r = useWeeklyRecap(which?.weekStart ?? weekStartOf(localDay(today)));
  if (!which) return null;
  if (!r) return <section className="card" aria-label="Weekly recap" />;
  return (
    <section className="card stack" aria-labelledby="h-recap">
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <span className="card-label spacer" id="h-recap">Weekly recap · {which.label}</span>
        <span className="small muted">{weekRangeLabel(r.weekStart)}</span>
      </div>
      <Stats r={r} units={units} />
      <Link to={`/recap?week=${r.weekStart}`} className="small">See the full recap</Link>
    </section>
  );
}

/** RC-01 Weekly recap page, any week. Read-only. */
export function RecapPage() {
  const [params, setParams] = useSearchParams();
  const units = useProfile()?.units ?? 'metric';
  const exercises = useExercises() ?? [];
  const names = new Map(exercises.map((x) => [x.id, x.name]));
  const thisWeek = weekStartOf(localDay());
  const asked = params.get('week');
  const weekStart = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? weekStartOf(asked) : (recapWeekForHome()?.weekStart ?? thisWeek);
  const r = useWeeklyRecap(weekStart);
  // Calories are opt-in for every post, never remembered.
  const [withKcal, setWithKcal] = useState(false);
  const go = (n: number) => { setWithKcal(false); setParams({ week: addDays(weekStart, n * 7) }, { replace: true }); };

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="spacer">
          <h2>Weekly recap</h2>
          <p className="small muted">{weekRangeLabel(weekStart)}{weekStart === thisWeek ? ' · this week so far' : ''}</p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => go(-1)} aria-label="Previous week">‹</button>
        <button type="button" className="btn btn-ghost" onClick={() => go(1)} disabled={weekStart >= thisWeek} aria-label="Next week">›</button>
      </div>

      {r && (
        <>
          <section className="card stack" aria-label="Week totals">
            <Stats r={r} units={units} />
            {r.workouts > 0 && (
              <p className="small muted">
                {formatDuration(r.durationMs)} training · {r.workingSets} working set{r.workingSets === 1 ? '' : 's'}
              </p>
            )}
          </section>

          <section className="card stack" aria-labelledby="rc-prs">
            <span className="card-label" id="rc-prs">Personal records</span>
            {r.records.length ? (
              <>
                <ul className="list">
                  {r.records.map((p) => (
                    <li key={`${p.exerciseId}-${p.kind}`} className="list-row">
                      <span className="tag" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', cursor: 'default' }}>PR</span>
                      <span className="spacer">
                        <span style={{ display: 'block', fontWeight: 500 }}>{names.get(p.exerciseId) ?? 'Exercise'}</span>
                        <span className="small muted">{p.kind}: {recordText(p, units)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                {r.records.some((p) => p.kind === 'Estimated 1RM') && <p className="xsmall muted">Estimated 1RM uses the Epley formula on sets of 12 reps or fewer. It's an estimate, not a tested max.</p>}
              </>
            ) : (
              <p className="small muted">No new records this week. Records start after your first session with an exercise.</p>
            )}
          </section>

          {r.workouts > 0 && (
            <ShareWorkout
              key={weekStart}
              noun="recap"
              workoutUid={recapPostUid(weekStart)}
              build={() => buildSharedRecap(r, (id) => names.get(id), weekRangeLabel(weekStart), withKcal)}
              describe={(b) => describeRecap(b as SharedRecap)}
              options={
                r.avgKcal !== null && (
                  <label className="choice">
                    <input type="checkbox" checked={withKcal} onChange={(e) => setWithKcal(e.target.checked)} />
                    <span>Include my average calories ({r.avgKcal.toLocaleString('en-US')} kcal a day)</span>
                  </label>
                )
              }
            />
          )}

          <p className="xsmall muted">Built from what you logged on this device and your synced account. Average calories count only days with food logged.</p>
        </>
      )}
    </div>
  );
}

function describeRecap(b: SharedRecap): string {
  const kcal = b.avgKcal !== undefined ? `, and your average calories (${b.avgKcal.toLocaleString('en-US')} kcal a day)` : '';
  return `Followers will see: ${b.name}, your number of workouts, training time, volume, working sets${b.records.length ? ' and new records' : ''}${kcal}. Body weight, food details, notes and check-ins are never shared.`;
}
