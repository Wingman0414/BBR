import Dexie, { type EntityTable } from 'dexie';
import type { Activity, Goal, MacroTargets, Sex } from '../domain/targets';
import type { UnitSystem } from '../domain/units';
import type { Exercise } from '../domain/exercises';
import type { RoutineExercise, WorkoutExercise } from '../domain/training';
import type { Food, Meal, Nutrients, FoodSource, Ingredient, Recipe } from '../domain/nutrition';
import type { PlanItemLike } from '../domain/kitchen';
import type { MeasureSite, Pose } from '../domain/body';
import type { CheckInLike } from '../domain/readiness';

export type Experience = 'new' | 'some' | 'experienced';
export type Equipment = 'commercial' | 'home' | 'minimal';
export type ThemePref = 'system' | 'dark' | 'light' | 'high-contrast';
export type MotionPref = 'system' | 'reduce';
/** Color scheme for buttons, highlights and links. The logo keeps its teal. */
export type AccentPref = 'teal' | 'ice' | 'volt' | 'ember' | 'violet' | 'crimson';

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
  /** Fuel's training or rest-day target follows the weekly plan. Missing means on. */
  fuelFollowsPlan?: boolean;
  /** Goal body weight in kg, if set. */
  goalWeightKg?: number | null;
  /** Daily water goal the user set, in ml. Unset uses the estimate from setup. */
  waterGoalMl?: number | null;
  updatedAt: number;
}

export interface Settings {
  id: 'me';
  theme: ThemePref;
  motion: MotionPref;
  /** Optional: settings saved before color schemes existed use teal. */
  accent?: AccentPref;
  installTipDismissed: boolean;
}

export interface WaterLog {
  id?: number;
  /** Random id used for cloud sync. */
  uid?: string;
  day: string;
  ml: number;
  at: number;
}

export interface WeightLog {
  id?: number;
  /** Random id used for cloud sync. */
  uid?: string;
  day: string;
  kg: number;
  at: number;
  note?: string;
}

export interface TargetChange {
  id?: number;
  /** Random id used for cloud sync. */
  uid?: string;
  at: number;
  targets: NonNullable<Profile['targets']>;
  reason: string;
}

export interface Routine {
  id?: number;
  /** Random id used for cloud sync. */
  uid?: string;
  name: string;
  notes: string;
  exercises: RoutineExercise[];
  /** Weekly plan: days of the week this routine is planned on, 0 = Monday ... 6 = Sunday. */
  days?: number[];
  createdAt: number;
  updatedAt: number;
}

export interface Workout {
  id?: number;
  /** Random id used for cloud sync. */
  uid?: string;
  name: string;
  routineId?: number;
  /** Routine link that survives sync between devices. */
  routineUid?: string;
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
  /** Set on workouts brought in from another app, so one import can be undone as a whole. */
  importBatch?: string;
}

export type CustomExercise = Exercise & { custom: true };

export interface DiaryEntry {
  id?: number;
  /** Random id used for cloud sync. */
  uid?: string;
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
  /**
   * v0.9l: what went into this logged recipe, when you changed it for this entry only.
   * Each ingredient's amount and nutrients are for this entry, not the whole batch. The recipe itself is unchanged.
   */
  ingredients?: Ingredient[];
}

export interface DayTypeOverride {
  day: string;
  type: 'training' | 'rest';
}

export interface PlanItem extends PlanItemLike {
  id?: number;
  /** Random id used for cloud sync. */
  uid?: string;
  day: string;
  meal: Meal;
  brand?: string;
  /** Diary entry made from this item, once logged. */
  loggedEntryId?: number;
  loggedEntryUid?: string;
  at: number;
}

/** A grocery item typed by the user for a week. */
export interface GroceryExtra {
  id?: number;
  /** Random id used for cloud sync. */
  uid?: string;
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
  /** Random id used for cloud sync. */
  uid?: string;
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

/** One food in a saved meal: a snapshot like a diary entry, so it logs the same every time. */
export interface SavedMealItem {
  foodId: string;
  foodName: string;
  brand?: string;
  source: FoodSource;
  quantity: number;
  servingLabel: string;
  servingAmount: number;
  nutrients: Nutrients;
}

/** A meal you eat often, logged in one tap. */
export interface SavedMeal {
  id: string;
  name: string;
  items: SavedMealItem[];
  updatedAt: number;
}

export interface CheckIn extends CheckInLike {
  note?: string;
  at: number;
}

/** Last synced version of each record, so only changes are sent. Key is `${table}|${recordId}`. */
export interface SyncState {
  key: string;
  h: number;
}

export interface SyncMeta {
  id: 'me';
  userId: string;
  /** Highest server sequence number already pulled. */
  lastSeq: number;
  lastSyncAt?: number;
}

/** Tables with auto-increment ids. Each row also gets a random `uid`, so rows made on different devices never clash. */
export const AUTO_ID_TABLES = ['water', 'weight', 'targetHistory', 'routines', 'workouts', 'diary', 'plan', 'groceryExtras', 'measurements'] as const;

/** Marks a transaction that applies changes from the cloud, so ids are kept as they are. */
export const REMOTE_FLAG = '__bbrRemote';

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
  savedMeals!: EntityTable<SavedMeal, 'id'>;
  syncState!: EntityTable<SyncState, 'key'>;
  syncMeta!: EntityTable<SyncMeta, 'id'>;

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
    // v0.6: cloud sync. Auto-id tables get a `uid` index; existing rows are given one.
    this.version(7)
      .stores({
        water: '++id, day, uid',
        weight: '++id, day, uid',
        targetHistory: '++id, at, uid',
        routines: '++id, updatedAt, uid',
        workouts: '++id, status, startedAt, day, uid',
        diary: '++id, day, foodId, at, uid',
        plan: '++id, day, foodId, uid',
        groceryExtras: '++id, week, uid',
        measurements: '++id, day, site, uid',
        syncState: 'key',
        syncMeta: 'id',
      })
      .upgrade(async (tx) => {
        for (const name of AUTO_ID_TABLES) {
          await tx.table(name).toCollection().modify((row: { uid?: string }) => {
            row.uid ??= crypto.randomUUID();
          });
        }
      });

    // v0.8b: saved meals (a group of foods logged together).
    this.version(8).stores({
      savedMeals: 'id, name, updatedAt',
    });

    for (const name of AUTO_ID_TABLES) {
      const table = this.table(name);
      // A new row (no id yet) always gets a fresh uid, so copies of a row never share one.
      // Rows coming from the cloud keep theirs.
      table.hook('creating', (_pk, obj: { id?: number; uid?: string }, tx) => {
        const remote = (tx as unknown as Record<string, unknown>)[REMOTE_FLAG];
        if (!remote && (obj.id === undefined || !obj.uid)) obj.uid = crypto.randomUUID();
      });
      // Replacing a row with an object that lacks the uid keeps the old one.
      table.hook('updating', (mods, _pk, obj) => {
        const m = mods as Record<string, unknown>;
        if ('uid' in m && !m.uid) return { uid: (obj as { uid?: string }).uid ?? crypto.randomUUID() };
        return undefined;
      });
    }
  }
}

export const db = new BbrDb();

export const DEFAULT_SETTINGS: Settings = {
  id: 'me',
  theme: 'dark',
  motion: 'system',
  installTipDismissed: false,
};
