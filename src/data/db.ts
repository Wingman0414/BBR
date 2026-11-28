import Dexie, { type EntityTable } from 'dexie';
import type { Activity, Goal, MacroTargets, Sex } from '../domain/targets';
import type { UnitSystem } from '../domain/units';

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

export class BbrDb extends Dexie {
  profile!: EntityTable<Profile, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  water!: EntityTable<WaterLog, 'id'>;
  weight!: EntityTable<WeightLog, 'id'>;
  targetHistory!: EntityTable<TargetChange, 'id'>;

  constructor(name = 'bbr') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      settings: 'id',
      water: '++id, day',
      weight: '++id, day',
      targetHistory: '++id, at',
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
