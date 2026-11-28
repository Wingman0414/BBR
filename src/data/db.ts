import Dexie, { type EntityTable } from 'dexie';
import type { Activity, Goal, MacroTargets, Sex } from '../domain/targets';
import type { UnitSystem } from '../domain/units';
import type { Exercise } from '../domain/exercises';
import type { RoutineExercise, WorkoutExercise } from '../domain/training';
import type { Food, Meal, Nutrients, FoodSource, Recipe } from '../domain/nutrition';
import type { PlanItemLike } from '../domain/kitchen';
import type { MeasureSite, Pose } from '../domain/body';
import type { CheckInLike } from '../domain/readiness';

export type Experience = 'new' | 'some' | 'experienced';
export type Equipment = 'commercial' | 'home' | 'minimal';
export type ThemePref = 'system' | 'dark' | 'light' | 'high-contrast';
export type MotionPref = 'system' | 'reduce';

export interface Profile {
  id: 'me';
  units: UnitSystem;
  sex: Sex;
  birthYear: number | null;
  heightCm: number | null;
  /** Energy direction derived from goals (kept for compatibility). */
  goal: Goal;
  /** Everything the user picked; older profiles may not have it. */
  goals?: Goal[];
  pacePctPerWeek: number;
  activity: Activity;
  experience: Experience;
  trainingDaysPerWeek: number;
  equipment: Equipment;
  limitations: string;
  dietStyle: string;
  exclusions: string;
  /** Confirmed by the user after reviewing the estimate. */
  targets: { trainingDay: MacroTargets; restDay: MacroTargets; waterMl: number } | null;
  onboardingComplete: boolean;
  updatedAt: number;
}

export interface Settings {
  id: 'me';
  theme: ThemePref;
  motion: MotionPref;
  installTipDismissed: boolean;
}

export interface WaterLog {
  id?: number;
  day: string;
  ml: number;
  at: number;
}

export interface WeightLog {
  id?: number;
  day: string;
  kg: number;
  at: number;
  note?: string;
}

export interface TargetChange {
  id?: number;
  at: number;
  targets: NonNullable<Profile['targets']>;
  reason: string;
}

export interface Routine {
  id?: number;
  name: string;
  notes: string;
  exercises: RoutineExercise[];
  createdAt: number;
  updatedAt: number;
}

export interface Workout {
  id?: number;
  name: string;
  routineId?: number;
  status: 'active' | 'done';
  startedAt: number;
  finishedAt?: number;
  /** Date of the workout as a local YYYY-MM-DD, for the calendar and Home. */
  day: string;
  exercises: WorkoutExercise[];
  notes: string;
  effort?: number;
  /** Rest timer end time, kept so a reload resumes the countdown. */
  restEndsAt?: number;
  restTotalSec?: number;
}

export type CustomExercise = Exercise & { custom: true };

export interface DiaryEntry {
  id?: number;
  day: string;
  meal: Meal;
  foodId: string;
  foodName: string;
  brand?: string;
  source: FoodSource;
  quantity: number;
  servingLabel: string;
  /** Serving size in the food's base unit, kept so the entry can be edited later. */
  servingAmount: number;
  nutrients: Nutrients;
  at: number;
}

export interface DayTypeOverride {
  day: string;
  type: 'training' | 'rest';
}

export interface PlanItem extends PlanItemLike {
  id?: number;
  day: string;
  meal: Meal;
  brand?: string;
  /** Diary entry made from this item, once logged. */
  loggedEntryId?: number;
  at: number;
}

/** A grocery item typed by the user for a week. */
export interface GroceryExtra {
  id?: number;
  week: string;
  name: string;
  checked: boolean;
  at: number;
}

/** A ticked line of the generated list, per week. Key is `${week}|${line key}`. */
export interface GroceryCheck {
  key: string;
  week: string;
}

export interface Measurement {
  id?: number;
  day: string;
  site: MeasureSite;
  cm: number;
  at: number;
}

/** A progress photo. Kept only on this device; never included in exports. */
export interface ProgressPhoto {
  id?: number;
  day: string;
  pose: Pose;
  /** JPEG bytes, resized to at most 1600 px. Re-encoding drops camera metadata such as location. */
  data: ArrayBuffer;
  thumb: ArrayBuffer;
  type: string;
  w: number;
  h: number;
  note: string;
  at: number;
}

export interface CheckIn extends CheckInLike {
  note?: string;
  at: number;
}

export class BbrDb extends Dexie {
  profile!: EntityTable<Profile, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  water!: EntityTable<WaterLog, 'id'>;
  weight!: EntityTable<WeightLog, 'id'>;
  targetHistory!: EntityTable<TargetChange, 'id'>;
  routines!: EntityTable<Routine, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  customExercises!: EntityTable<CustomExercise, 'id'>;
  foods!: EntityTable<Food, 'id'>;
  diary!: EntityTable<DiaryEntry, 'id'>;
  dayTypes!: EntityTable<DayTypeOverride, 'day'>;
  recipes!: EntityTable<Recipe, 'id'>;
  plan!: EntityTable<PlanItem, 'id'>;
  groceryExtras!: EntityTable<GroceryExtra, 'id'>;
  groceryChecks!: EntityTable<GroceryCheck, 'key'>;
  measurements!: EntityTable<Measurement, 'id'>;
  photos!: EntityTable<ProgressPhoto, 'id'>;
  checkIns!: EntityTable<CheckIn, 'day'>;

  constructor(name = 'bbr') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      settings: 'id',
      water: '++id, day',
      weight: '++id, day',
      targetHistory: '++id, at',
    });
    // v0.2: training.
    this.version(2).stores({
      routines: '++id, updatedAt',
      workouts: '++id, status, startedAt, day',
      customExercises: 'id, name',
    });
    // v0.3: fuel. Foods hold custom foods and any looked-up foods saved for reuse.
    this.version(3).stores({
      foods: 'id, name, source, barcode, updatedAt',
      diary: '++id, day, foodId, at',
      dayTypes: 'day',
    });
    // Meal prep recipes. Each recipe also keeps a loggable food (id recipe-<id>).
    this.version(4).stores({
      recipes: 'id, name, updatedAt',
    });
    // v0.4: kitchen. Meal plan items and the grocery list.
    this.version(5).stores({
      plan: '++id, day, foodId',
      groceryExtras: '++id, week',
      groceryChecks: 'key, week',
    });
    // v0.5: progress and recover.
    this.version(6).stores({
      measurements: '++id, day, site',
      photos: '++id, day, pose',
      checkIns: 'day',
    });
  }
}

export const db = new BbrDb();

export const DEFAULT_SETTINGS: Settings = {
  id: 'me',
  theme: 'dark',
  motion: 'system',
  installTipDismissed: false,
};
