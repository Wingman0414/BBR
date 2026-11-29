import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_SETTINGS } from './db';
import { localDay } from '../domain/dates';
import { EXERCISES } from '../domain/exercises';
import { routineForWeekday, weekdayOf } from '../domain/schedule';

/** undefined while loading, null when no profile exists yet. */
export function useProfile() {
  return useLiveQuery(async () => (await db.profile.get('me')) ?? null, []);
}

export function useSettings() {
  return useLiveQuery(async () => (await db.settings.get('me')) ?? DEFAULT_SETTINGS, []) ?? DEFAULT_SETTINGS;
}

export function useWaterLogs(day = localDay()) {
  return useLiveQuery(() => db.water.where('day').equals(day).sortBy('at'), [day]);
}

export function useWaterToday(day = localDay()) {
  return useLiveQuery(async () => {
    const logs = await db.water.where('day').equals(day).toArray();
    return logs.reduce((sum, l) => sum + l.ml, 0);
  }, [day]);
}

export function useWeights() {
  return useLiveQuery(() => db.weight.orderBy('day').toArray(), []);
}

export function useRoutines() {
  return useLiveQuery(() => db.routines.orderBy('updatedAt').reverse().toArray(), []);
}

export function useActiveWorkout() {
  return useLiveQuery(async () => (await db.workouts.where('status').equals('active').first()) ?? null, []);
}

export function useFinishedWorkouts() {
  return useLiveQuery(async () => (await db.workouts.where('status').equals('done').toArray()).sort((a, b) => b.startedAt - a.startedAt), []);
}

export function useExercises() {
  return useLiveQuery(async () => {
    const custom = await db.customExercises.toArray();
    return [...EXERCISES, ...custom];
  }, []);
}

export function useDiary(day: string) {
  return useLiveQuery(() => db.diary.where('day').equals(day).sortBy('at'), [day]);
}

/**
 * Training or rest for a day: the user's override, else whether a workout was logged or is running,
 * else (today and later only, unless switched off) whether the weekly plan has a routine that day.
 */
export function useDayType(day: string) {
  return useLiveQuery(async () => {
    const override = await db.dayTypes.get(day);
    const workouts = await db.workouts.where('day').equals(day).count();
    const follows = (await db.profile.get('me'))?.fuelFollowsPlan !== false;
    const planned = follows && day >= localDay() ? routineForWeekday(await db.routines.toArray(), weekdayOf(day))?.name : undefined;
    return { override: override?.type, hasWorkout: workouts > 0, planned, training: workouts > 0 || !!planned };
  }, [day]);
}

export function useCustomFoods() {
  return useLiveQuery(() => db.foods.where('source').equals('custom').sortBy('name'), []);
}
