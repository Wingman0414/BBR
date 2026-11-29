import { db, DEFAULT_SETTINGS, type Profile, type Settings } from './db';
import { localDay } from '../domain/dates';

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('me')) ?? DEFAULT_SETTINGS;
}

export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<void> {
  const current = await getSettings();
  await db.settings.put({ ...current, ...patch, id: 'me' });
}

export async function saveProfile(profile: Omit<Profile, 'id' | 'updatedAt'>, reason = 'Onboarding'): Promise<void> {
  const previous = await db.profile.get('me');
  await db.transaction('rw', db.profile, db.targetHistory, async () => {
    await db.profile.put({ ...profile, id: 'me', updatedAt: Date.now() });
    const changed = JSON.stringify(previous?.targets) !== JSON.stringify(profile.targets);
    if (profile.targets && changed) {
      await db.targetHistory.add({ at: Date.now(), targets: profile.targets, reason });
    }
  });
}

/** Sets or clears the goal weight (kg). */
export async function setGoalWeight(kg: number | null): Promise<void> {
  await db.profile.update('me', { goalWeightKg: kg, updatedAt: Date.now() });
}

/** Whether Fuel's training or rest-day target follows the weekly plan (on unless switched off). */
export async function setFuelFollowsPlan(on: boolean): Promise<void> {
  await db.profile.update('me', { fuelFollowsPlan: on, updatedAt: Date.now() });
}

export async function addWater(ml: number, day = localDay()): Promise<void> {
  await db.water.add({ day, ml, at: Date.now() });
}

/** null goes back to the estimate from setup. */
export async function setWaterGoal(ml: number | null): Promise<void> {
  await db.profile.update('me', { waterGoalMl: ml, updatedAt: Date.now() });
}

export async function deleteWater(id: number): Promise<void> {
  await db.water.delete(id);
}

export async function undoLastWater(day = localDay()): Promise<void> {
  const last = await db.water.where('day').equals(day).last();
  if (last?.id !== undefined) await db.water.delete(last.id);
}

export async function addWeight(kg: number, day = localDay(), note?: string): Promise<number> {
  return (await db.weight.add({ day, kg, at: Date.now(), note })) as number;
}

export async function deleteWeight(id: number): Promise<void> {
  await db.weight.delete(id);
}

export async function exportAll(): Promise<string> {
  const [profile, settings, water, weight, targetHistory, routines, workouts, customExercises, foods, diary, dayTypes, recipes, plan, groceryExtras, groceryChecks, measurements, checkIns, savedMeals, photoCount] = await Promise.all([
    db.profile.toArray(),
    db.settings.toArray(),
    db.water.toArray(),
    db.weight.toArray(),
    db.targetHistory.toArray(),
    db.routines.toArray(),
    db.workouts.toArray(),
    db.customExercises.toArray(),
    db.foods.toArray(),
    db.diary.toArray(),
    db.dayTypes.toArray(),
    db.recipes.toArray(),
    db.plan.toArray(),
    db.groceryExtras.toArray(),
    db.groceryChecks.toArray(),
    db.measurements.toArray(),
    db.checkIns.toArray(),
    db.savedMeals.toArray(),
    db.photos.count(),
  ]);
  return JSON.stringify(
    { app: 'Built Beyond Reps', format: 6, exportedAt: new Date().toISOString(), profile, settings, water, weight, targetHistory, routines, workouts, customExercises, foods, diary, dayTypes, recipes, plan, groceryExtras, groceryChecks, measurements, checkIns, savedMeals,
      // Photos stay on this device and are never exported.
      photosNotIncluded: photoCount },
    null,
    2,
  );
}

export async function deleteAllData(): Promise<void> {
  const tables = [db.profile, db.settings, db.water, db.weight, db.targetHistory, db.routines, db.workouts, db.customExercises, db.foods, db.diary, db.dayTypes, db.recipes, db.plan, db.groceryExtras, db.groceryChecks, db.measurements, db.photos, db.checkIns, db.savedMeals, db.syncState, db.syncMeta];
  await db.transaction('rw', tables, async () => {
    await Promise.all(tables.map((t) => t.clear()));
  });
}
