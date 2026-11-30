import { Link } from 'react-router-dom';
import { CardIcon } from '../components/CardIcon';
import { PlannedWorkoutCard } from './train/PlannedWorkoutCard';
import { FuelCard, mealNow } from './fuel/FuelCard';
import { ActionTiles } from '../components/ActionTiles';
import { CheckInIcon, DropIcon, FuelIcon, ScaleIcon, ScanIcon, TrainIcon } from '../components/Icons';
import { ReadinessCard } from './progress/ReadinessCard';
import { MilestonesCard } from './milestones/Milestones';
import { DayMuscles } from './progress/MuscleMap';
import { exerciseMap } from '../data/training';
import './progress/progress.css';
import { WeeklyRecapCard } from './recap/Recap';
import { useExercises, useFinishedWorkouts, useProfile, useRoutines, useWaterToday, useWeights } from '../data/hooks';
import { hasPlan, routineForWeekday } from '../domain/schedule';
import { addWater, undoLastWater } from '../data/repo';
import { formatLongDate, localDay, weekDays } from '../domain/dates';
import { formatVolume, formatWeight, waterSteps } from '../domain/units';
import { waterGoal } from '../domain/water';
import { sevenDayAverage } from '../domain/trend';


/** HM-01. Cards for features not built yet say when they arrive instead of showing fake data. */
export function Home() {
  const profile = useProfile();
  const waterMl = useWaterToday() ?? 0;
  const weights = useWeights() ?? [];
  const today = new Date();
  const todayKey = localDay(today);
  const units = profile?.units ?? 'metric';
  const waterTarget = waterGoal(profile);
  const trend = sevenDayAverage(weights);
  const latestTrend = trend[trend.length - 1];
  const routines = useRoutines() ?? [];
  const finished = useFinishedWorkouts() ?? [];
  const planned = hasPlan(routines);
  const trainedDays = new Set(finished.map((w) => w.day));
  const exercises = exerciseMap(useExercises() ?? []);

  return (
    <div className="stack home" style={{ gap: 16 }}>
      <p className="muted">{formatLongDate(today)}</p>

      <nav aria-label="This week" style={{ maxWidth: 560 }}>
        <ol className="week-strip" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center' }}>
          {weekDays(today).map((d, i) => {
            const isToday = localDay(d) === todayKey;
            const trained = trainedDays.has(localDay(d));
            const planName = planned ? routineForWeekday(routines, i)?.name : undefined;
            // Past days show what happened; today and later show the plan. Missed days don't carry over.
            const past = localDay(d) < todayKey;
            const dot = trained || (!past && planName) ? 'train' : planned ? 'rest' : null;
            return (
              <li key={d.toISOString()}>
                <Link
                  to={isToday ? '/calendar' : `/calendar?day=${localDay(d)}`}
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={`${d.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}${trained ? ', trained' : dot === 'train' ? `, ${planName} planned` : dot === 'rest' ? ', rest day' : ''}`}
                  style={{ display: 'block', padding: '6px 0', borderRadius: 10, textDecoration: 'none', color: isToday ? 'var(--on-accent)' : 'var(--text-secondary)', background: isToday ? 'var(--accent)' : 'transparent', fontSize: '0.75rem' }}
                >
                  {d.toLocaleDateString('en-US', { weekday: 'narrow' })}
                  <b className="num" style={{ display: 'block', fontSize: '1rem', color: isToday ? 'var(--on-accent)' : 'var(--text)' }}>{d.getDate()}</b>
                  {dot && <i aria-hidden="true" className={`week-dot week-dot-${dot}`} />}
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

      <ActionTiles
        label="Shortcuts"
        items={[
          { to: '/train', label: 'Workout', Icon: TrainIcon },
          { to: `/fuel/add?meal=${mealNow()}`, label: 'Log food', Icon: FuelIcon },
          { to: `/fuel/add?scan=1&meal=${mealNow()}`, label: 'Scan', Icon: ScanIcon },
          { to: '/progress?view=recover', label: 'Check-in', Icon: CheckInIcon },
        ]}
      />

      <WeeklyRecapCard today={today} />

      <div className="home-grid" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))' }}>
        <PlannedWorkoutCard />
        {finished.length > 0 && <DayMuscles workouts={finished} exercises={exercises} today={today} />}

        <FuelCard />

        <section className="card stack" aria-labelledby="h-water">
          <div className="row">
            <div>
              <div className="card-head"><CardIcon Icon={DropIcon} tint="sky" /><span className="card-label" id="h-water">Water</span></div>
              <div className="num" style={{ fontSize: '1.25rem', fontWeight: 600 }}>
                {formatVolume(waterMl, units)} <span className="muted small">of {formatVolume(waterTarget, units)}</span>
              </div>
            </div>
            <span className="spacer" />
            <button type="button" className="btn btn-ghost" onClick={() => addWater(waterSteps(units)[0]!.ml)} aria-label={`Add ${waterSteps(units)[0]!.label} of water. Today ${formatVolume(waterMl, units)}.`}>+{waterSteps(units)[0]!.label}</button>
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
            <p className="small muted">Log your weight from + Log to start a trend.</p>
          )}
        </section>

        <ReadinessCard />

        <MilestonesCard />
      </div>
    </div>
  );
}
