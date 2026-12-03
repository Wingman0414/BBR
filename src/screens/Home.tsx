import { Link, useSearchParams } from 'react-router-dom';
import { CardIcon } from '../components/CardIcon';
import { PlannedWorkoutCard } from './train/PlannedWorkoutCard';
import { FuelCard, mealNow } from './fuel/FuelCard';
import { ActionTiles } from '../components/ActionTiles';
import { CheckInIcon, FuelIcon, ScaleIcon, ScanIcon, TrainIcon } from '../components/Icons';
import { ReadinessCard } from './progress/ReadinessCard';
import { MilestonesCard } from './milestones/Milestones';
import { DayMuscles } from './progress/MuscleMap';
import { exerciseMap } from '../data/training';
import './progress/progress.css';
import { WeeklyRecapCard } from './recap/Recap';
import { WaterCard } from './fuel/WaterCard';
import { useExercises, useFinishedWorkouts, useProfile, useRoutines, useWeights } from '../data/hooks';
import { hasPlan, routineForWeekday } from '../domain/schedule';
import { addDays, dayLabel, formatLongDate, localDay, weekDays } from '../domain/dates';
import { formatWeight } from '../domain/units';
import { sevenDayAverage } from '../domain/trend';


const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * HM-01. Cards for features not built yet say when they arrive instead of showing fake data.
 * HM-06: tap a day in the week strip, or step with the arrows, to see Home as it was that day (?day=YYYY-MM-DD).
 */
export function Home() {
  const [params, setParams] = useSearchParams();
  const profile = useProfile();
  const weights = useWeights() ?? [];
  const now = new Date();
  const todayKey = localDay(now);
  const asked = params.get('day');
  const day = asked && DAY_RE.test(asked) && !Number.isNaN(Date.parse(asked)) ? asked : todayKey;
  const isToday = day === todayKey;
  const selected = isToday ? now : new Date(`${day}T12:00:00`);
  const go = (d: string) => setParams(d === todayKey ? {} : { day: d }, { replace: true });
  const units = profile?.units ?? 'metric';
  const trend = sevenDayAverage(weights).filter((p) => p.day <= day);
  const latestTrend = trend[trend.length - 1];
  const routines = useRoutines() ?? [];
  const finished = useFinishedWorkouts() ?? [];
  const planned = hasPlan(routines);
  const trainedDays = new Set(finished.map((w) => w.day));
  const exercises = exerciseMap(useExercises() ?? []);
  const dayQ = isToday ? '' : `&day=${day}`;

  return (
    <div className="stack home" style={{ gap: 16 }}>
      <div className="row home-day-nav" style={{ maxWidth: 560, gap: 8 }}>
        <button type="button" className="icon-btn" style={{ minWidth: 36, minHeight: 36 }} aria-label="Previous day" onClick={() => go(addDays(day, -1))}>‹</button>
        <p className={isToday ? 'muted' : undefined} aria-live="polite" style={{ margin: 0, whiteSpace: 'nowrap', fontWeight: isToday ? undefined : 600 }}>
          {isToday ? formatLongDate(selected) : dayLabel(day, todayKey) === 'Yesterday' ? `Yesterday, ${selected.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : formatLongDate(selected)}
        </p>
        <button type="button" className="icon-btn" style={{ minWidth: 36, minHeight: 36 }} aria-label="Next day" onClick={() => go(addDays(day, 1))}>›</button>
        <span className="spacer" />
        {!isToday && (
          <button type="button" className="btn btn-soft" style={{ minHeight: 36, padding: '0 12px', fontSize: '0.875rem' }} aria-label="Back to today" onClick={() => go(todayKey)}>Today</button>
        )}
        <Link to={isToday ? '/calendar' : `/calendar?day=${day}`} className="small" aria-label="Open calendar">Calendar</Link>
      </div>

      <nav aria-label="This week" style={{ maxWidth: 560 }}>
        <ol className="week-strip" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center' }}>
          {weekDays(selected).map((d, i) => {
            const key = localDay(d);
            const isTodayCell = key === todayKey;
            const picked = key === day;
            const trained = trainedDays.has(key);
            const planName = planned ? routineForWeekday(routines, i)?.name : undefined;
            // Past days show what happened; today and later show the plan. Missed days don't carry over.
            const past = key < todayKey;
            const dot = trained || (!past && planName) ? 'train' : planned ? 'rest' : null;
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => go(key)}
                  aria-pressed={picked}
                  aria-current={isTodayCell ? 'date' : undefined}
                  aria-label={`${isTodayCell ? 'Today, ' : ''}${d.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}${trained ? ', trained' : dot === 'train' ? `, ${planName} planned` : dot === 'rest' ? ', rest day' : ''}`}
                  style={{ display: 'block', width: '100%', padding: '6px 0', border: 0, borderRadius: 10, cursor: 'pointer', font: 'inherit', color: picked ? 'var(--on-accent)' : 'var(--text-secondary)', background: picked ? 'var(--accent)' : 'transparent', boxShadow: isTodayCell && !picked ? 'inset 0 0 0 1.5px var(--accent)' : undefined, fontSize: '0.75rem' }}
                >
                  {d.toLocaleDateString('en-US', { weekday: 'narrow' })}
                  <b className="num" style={{ display: 'block', fontSize: '1rem', color: picked ? 'var(--on-accent)' : 'var(--text)' }}>{d.getDate()}</b>
                  {dot && <i aria-hidden="true" className={`week-dot week-dot-${dot}`} />}
                </button>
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

      <ActionTiles
        label="Shortcuts"
        items={[
          { to: '/train', label: 'Workout', Icon: TrainIcon },
          { to: `/fuel/add?meal=${mealNow()}${dayQ}`, label: 'Log food', Icon: FuelIcon },
          { to: `/fuel/add?scan=1&meal=${mealNow()}${dayQ}`, label: 'Scan', Icon: ScanIcon },
          { to: '/progress?view=recover', label: 'Check-in', Icon: CheckInIcon },
        ]}
      />

      {isToday && <WeeklyRecapCard today={now} />}

      <div className="home-grid" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))' }}>
        <PlannedWorkoutCard day={day} />
        {finished.length > 0 && <DayMuscles key={day} workouts={finished} exercises={exercises} today={selected} />}

        <FuelCard day={day} />

        <WaterCard day={day} progressLabel={isToday ? 'Water today' : 'Water this day'} />

        <section className="card stack" aria-labelledby="h-weight">
          <div className="card-head"><CardIcon Icon={ScaleIcon} tint="orange" /><span className="card-label" id="h-weight">Weight, 7-day average</span></div>
          {latestTrend ? (
            <>
              <span className="num" style={{ fontSize: '1.5rem', fontWeight: 600 }}>{formatWeight(latestTrend.kg, units)}</span>
              {profile?.goalWeightKg ? (
                <span className="small muted">
                  {Math.abs(profile.goalWeightKg - latestTrend.kg) <= 0.5
                    ? 'At your goal'
                    : `${formatWeight(Math.abs(profile.goalWeightKg - latestTrend.kg), units)} to goal (${formatWeight(profile.goalWeightKg, units)})`}
                </span>
              ) : null}
              <Link to="/progress" className="small">See trend</Link>
            </>
          ) : (
            <p className="small muted">{isToday ? 'Log your weight from + Log to start a trend.' : 'No weigh-ins up to this day.'}</p>
          )}
        </section>

        <ReadinessCard day={day} />

        <MilestonesCard />
      </div>
    </div>
  );
}
