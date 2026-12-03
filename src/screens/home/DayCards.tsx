import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CardIcon } from '../../components/CardIcon';
import { ScaleIcon } from '../../components/Icons';
import { PlannedWorkoutCard } from '../train/PlannedWorkoutCard';
import { FuelCard } from '../fuel/FuelCard';
import { WaterCard } from '../fuel/WaterCard';
import { ReadinessCard } from '../progress/ReadinessCard';
import { DayMuscles } from '../progress/MuscleMap';
import '../progress/progress.css';
import { exerciseMap } from '../../data/training';
import { useExercises, useFinishedWorkouts, useProfile, useWeights } from '../../data/hooks';
import { localDay } from '../../domain/dates';
import { formatWeight } from '../../domain/units';
import { sevenDayAverage } from '../../domain/trend';

/**
 * The Home cards for one day (HM-06): workout, muscles worked, fuel, water, weight trend and readiness.
 * Used by Home and by the calendar's day view, so a day looks the same in both.
 */
export function DayCards({ day, children }: { day: string; children?: ReactNode }) {
  const profile = useProfile();
  const weights = useWeights() ?? [];
  const finished = useFinishedWorkouts() ?? [];
  const exercises = exerciseMap(useExercises() ?? []);
  const isToday = day === localDay();
  const selected = isToday ? new Date() : new Date(`${day}T12:00:00`);
  const units = profile?.units ?? 'metric';
  const trend = sevenDayAverage(weights).filter((p) => p.day <= day);
  const latestTrend = trend[trend.length - 1];

  return (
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

      {children}
    </div>
  );
}
