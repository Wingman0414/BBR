import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_SETTINGS } from './db';
import { localDay } from '../domain/dates';

/** undefined while loading, null when no profile exists yet. */
export function useProfile() {
  return useLiveQuery(async () => (await db.profile.get('me')) ?? null, []);
}

export function useSettings() {
  return useLiveQuery(async () => (await db.settings.get('me')) ?? DEFAULT_SETTINGS, []) ?? DEFAULT_SETTINGS;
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
