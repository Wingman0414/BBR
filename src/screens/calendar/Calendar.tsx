import { DayCards } from '../home/DayCards';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { useProfile } from '../../data/hooks';
import { dayLabel, localDay } from '../../domain/dates';
import {
  addPlannedWorkouts, dayAriaLabel, isDayKey, isMonthKey, monthGrid, monthLabel, monthOf, monthTotals, shiftMonth, summarizeDays, type DaySummary,
} from '../../domain/calendar';
import { dayType, MEAL_LABEL, MEALS, sumNutrients } from '../../domain/nutrition';
import { BAND_LABEL, readiness } from '../../domain/readiness';
import { formatWeight } from '../../domain/units';
import { formatLength, SITE_LABEL } from '../../domain/body';
import { routineForWeekday, weekdayOf } from '../../domain/schedule';
import { startWorkout } from '../../data/training';
import './calendar.css';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Calendar: a month of training, food, planned meals and check-ins. Read-only; each day links to where it was logged. */
export function Calendar() {
  const [params, setParams] = useSearchParams();
  const today = localDay();
  const selected = isDayKey(params.get('day')) ? params.get('day')! : today;
  const month = isMonthKey(params.get('month')) ? params.get('month')! : monthOf(selected);
  const weeks = monthGrid(month);
  const from = weeks[0]![0]!;
  const to = weeks[weeks.length - 1]![6]!;

  const go = (next: { month?: string; day?: string }) => {
    const m = next.month ?? month;
    const d = next.day ?? selected;
    const p: Record<string, string> = {};
    if (d !== today) p.day = d;
    if (m !== monthOf(d)) p.month = m;
    setParams(p, { replace: true });
  };

  const days = useLiveQuery(async () => {
    const [workouts, diary, plan, weights, measurements, checkIns, routines] = await Promise.all([
      db.workouts.where('day').between(from, to, true, true).toArray(),
      db.diary.where('day').between(from, to, true, true).toArray(),
      db.plan.where('day').between(from, to, true, true).toArray(),
      db.weight.where('day').between(from, to, true, true).toArray(),
      db.measurements.where('day').between(from, to, true, true).toArray(),
      db.checkIns.where('day').between(from, to, true, true).toArray(),
      db.routines.toArray(),
    ]);
    return addPlannedWorkouts(summarizeDays({ workouts, diary, plan, weights, measurements, checkIns }), weeks.flat(), routines, today);
  }, [from, to, today]);

  const totals = days ? monthTotals(month, days) : null;

  const onGridKey = (e: React.KeyboardEvent, day: string) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const d = new Date(`${day}T12:00:00`);
    d.setDate(d.getDate() + step);
    const next = localDay(d);
    go({ day: next, month: monthOf(next) });
    window.requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus());
  };

  return (
    <div className="calendar stack" style={{ gap: 16 }}>
      <nav className="day-nav row" aria-label="Month">
        <button type="button" className="icon-btn" onClick={() => go({ month: shiftMonth(month, -1) })} aria-label="Previous month">‹</button>
        <h2 className="spacer" style={{ textAlign: 'center', fontSize: '1.125rem' }} aria-live="polite">{monthLabel(month)}</h2>
        <button type="button" className="icon-btn" onClick={() => go({ month: shiftMonth(month, 1) })} aria-label="Next month">›</button>
      </nav>
      {(month !== monthOf(today) || selected !== today) && (
        <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-start', minHeight: 36 }} onClick={() => setParams({}, { replace: true })}>
          Back to today
        </button>
      )}

      <div className="cal-layout">
        <section className="card stack" aria-label={`${monthLabel(month)} calendar`}>
          <table className="cal-grid" role="grid" aria-label={monthLabel(month)}>
            <thead>
              <tr>{WEEKDAYS.map((w) => <th key={w} scope="col" abbr={w}><span aria-hidden="true">{w.slice(0, 1)}</span><span className="visually-hidden">{w}</span></th>)}</tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week[0]}>
                  {week.map((day) => {
                    const s = days?.get(day);
                    const outside = monthOf(day) !== month;
                    return (
                      <td key={day}>
                        <button
                          type="button"
                          data-day={day}
                          className="cal-day"
                          data-outside={outside || undefined}
                          aria-pressed={day === selected}
                          aria-current={day === today ? 'date' : undefined}
                          aria-label={dayAriaLabel(day, s, today)}
                          tabIndex={day === selected ? 0 : -1}
                          onClick={() => go({ day, month: monthOf(day) })}
                          onKeyDown={(e) => onGridKey(e, day)}
                        >
                          <span className="cal-num num">{Number(day.slice(8))}</span>
                          <Markers s={s} />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="cal-legend xsmall muted" aria-label="Key">
            <li><i className="dot dot-train" /> Workout</li>
            <li><i className="dot dot-train-planned" /> Workout planned</li>
            <li><i className="dot dot-food" /> Food logged</li>
            <li><i className="dot dot-plan" /> Meals planned</li>
            <li><i className="dot dot-body" /> Weigh-in or check-in</li>
          </ul>
          {totals && (
            <p className="small muted" aria-live="polite">
              This month: {totals.workouts} {totals.workouts === 1 ? 'workout' : 'workouts'} · food logged on {totals.foodDays} {totals.foodDays === 1 ? 'day' : 'days'} · {totals.weighIns} {totals.weighIns === 1 ? 'weigh-in' : 'weigh-ins'} · {totals.checkIns} {totals.checkIns === 1 ? 'check-in' : 'check-ins'}
            </p>
          )}
        </section>

        <DayDetail day={selected} today={today} />
      </div>

      <section className="stack" aria-labelledby="cal-cards-title" style={{ gap: 12, maxWidth: 1040 }}>
        <div className="row" style={{ alignItems: 'baseline' }}>
          <h2 id="cal-cards-title" className="spacer" style={{ fontSize: '1.125rem' }}>{dayLabel(selected, today)} in full</h2>
          <Link className="small" to={selected === today ? '/home' : `/home?day=${selected}`}>Open on Home</Link>
        </div>
        <DayCards day={selected} />
      </section>
    </div>
  );
}

function Markers({ s }: { s: DaySummary | undefined }) {
  if (!s) return <span className="cal-dots" />;
  return (
    <span className="cal-dots" aria-hidden="true">
      {(s.workouts > 0 || s.activeWorkout) && <i className="dot dot-train" />}
      {s.plannedWorkout && <i className="dot dot-train-planned" />}
      {s.foodEntries > 0 && <i className="dot dot-food" />}
      {s.plannedLeft > 0 && <i className="dot dot-plan" />}
      {(s.weighIn || s.checkIn || s.measured) && <i className="dot dot-body" />}
    </span>
  );
}

function DayDetail({ day, today }: { day: string; today: string }) {
  const navigate = useNavigate();
  const profile = useProfile();
  const units = profile?.units ?? 'metric';
  const data = useLiveQuery(async () => {
    const [workouts, diary, plan, weights, measurements, checkIn, override, history, routines] = await Promise.all([
      db.workouts.where('day').equals(day).sortBy('startedAt'),
      db.diary.where('day').equals(day).toArray(),
      db.plan.where('day').equals(day).toArray(),
      db.weight.where('day').equals(day).sortBy('at'),
      db.measurements.where('day').equals(day).sortBy('at'),
      db.checkIns.get(day),
      db.dayTypes.get(day),
      db.checkIns.where('day').below(day).reverse().limit(40).toArray(),
      db.routines.toArray(),
    ]);
    const plannedRoutine = day >= today && !workouts.length ? routineForWeekday(routines, weekdayOf(day)) : undefined;
    return { day, workouts, diary, plan, weights, measurements, checkIn, override: override?.type, history, plannedRoutine };
  }, [day, today]);

  // The last result is kept while a newly picked day loads; don't show it under the new date.
  if (!data || data.day !== day) return <section className="card cal-detail" aria-label="Day details" />;

  const type = dayType(data.override, data.workouts.length > 0 || !!data.plannedRoutine);
  const planned = data.plannedRoutine;
  const target = profile?.targets ? (type === 'training' ? profile.targets.trainingDay : profile.targets.restDay) : undefined;
  const total = sumNutrients(data.diary.map((e) => e.nutrients));
  const plannedLeft = data.plan.filter((p) => p.loggedEntryId === undefined && !p.loggedEntryUid);
  const latestWeight = data.weights[data.weights.length - 1];
  const r = data.checkIn ? readiness(data.checkIn, data.history) : null;
  const dayQuery = day === today ? '' : `?day=${day}`;
  const future = day > today;
  const nothing = !data.workouts.length && !planned && !data.diary.length && !data.plan.length && !latestWeight && !data.measurements.length && !data.checkIn;

  return (
    <section className="card stack cal-detail" aria-labelledby="cal-day-title" aria-live="polite">
      <div className="row" style={{ alignItems: 'baseline' }}>
        <h2 id="cal-day-title" style={{ fontSize: '1.125rem' }}>{dayLabel(day, today)}</h2>
        <span className="spacer" />
        <span className="tag">{type === 'training' ? 'Training day' : 'Rest day'}</span>
      </div>
      {['Today', 'Yesterday', 'Tomorrow'].includes(dayLabel(day, today)) ? (
        <p className="small muted" style={{ marginTop: -8 }}>{new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
      ) : null}

      <div className="stack" style={{ gap: 4 }}>
        <span className="card-label">Training</span>
        {data.workouts.length ? (
          <ul className="cal-list">
            {data.workouts.map((w) => (
              <li key={w.id}>
                {w.status === 'active' ? (
                  <Link to="/train/workout">{w.name} <span className="muted small">· in progress</span></Link>
                ) : (
                  <Link to={`/train/history/${w.id}`}>
                    {w.name}
                    <span className="muted small"> · {w.exercises.length} {w.exercises.length === 1 ? 'exercise' : 'exercises'}{w.finishedAt ? ` · ${Math.max(1, Math.round((w.finishedAt - w.startedAt) / 60000))} min` : ''}</span>
                  </Link>
                )}
              </li>
            ))}
          </ul>
        ) : planned ? (
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <p className="small spacer">{planned.name} <span className="muted">· planned</span></p>
            {day === today && (
              <button type="button" className="btn btn-soft" style={{ minHeight: 36 }} onClick={async () => { await startWorkout(planned); navigate('/train/workout'); }}>Start</button>
            )}
          </div>
        ) : (
          <p className="small muted">{future ? 'Nothing logged yet.' : 'No workout logged.'}</p>
        )}
      </div>

      <div className="stack" style={{ gap: 4 }}>
        <span className="card-label">Food</span>
        {data.diary.length ? (
          <>
            <p className="small">
              <b className="num">{Math.round(total.kcal).toLocaleString('en-US')}</b>
              {target ? ` of ${target.kcal.toLocaleString('en-US')}` : ''} kcal · <b className="num">{Math.round(total.proteinG)}</b>
              {target ? ` of ${target.proteinG}` : ''} g protein
            </p>
            <p className="xsmall muted">
              {MEALS.filter((m) => data.diary.some((e) => e.meal === m)).map((m) => MEAL_LABEL[m]).join(' · ')} · {data.diary.length} {data.diary.length === 1 ? 'item' : 'items'}
            </p>
          </>
        ) : (
          <p className="small muted">No food logged.</p>
        )}
        {plannedLeft.length > 0 && (
          <p className="small">
            {plannedLeft.length} planned {plannedLeft.length === 1 ? 'item' : 'items'} not in the diary
            {' '}<span className="muted">({[...new Set(plannedLeft.map((p) => MEAL_LABEL[p.meal]))].join(', ')})</span>
          </p>
        )}
        <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
          {!future && <Link className="small" to={`/fuel${dayQuery}`}>Open diary</Link>}
          <Link className="small" to={`/fuel/plan${dayQuery}`}>Open meal plan</Link>
        </div>
      </div>

      {(latestWeight || data.measurements.length > 0 || data.checkIn) && (
        <div className="stack" style={{ gap: 4 }}>
          <span className="card-label">Body and recovery</span>
          <ul className="cal-list small">
            {latestWeight && <li><Link to="/progress">Weigh-in: {formatWeight(latestWeight.kg, units)}</Link></li>}
            {data.measurements.length > 0 && (
              <li><Link to="/progress">{data.measurements.map((m) => `${SITE_LABEL[m.site]} ${formatLength(m.cm, units)}`).join(' · ')}</Link></li>
            )}
            {data.checkIn && (
              <li>
                <Link to="/progress?view=recover">
                  Check-in{r?.score != null ? `: readiness ${r.score} / 100, ${BAND_LABEL[r.band!]}` : ' saved'}
                </Link>
                {r?.score != null && <span className="xsmall muted"> · estimate</span>}
              </li>
            )}
          </ul>
        </div>
      )}

      {nothing && !future && <p className="xsmall muted">Nothing was logged on this day.</p>}
    </section>
  );
}
