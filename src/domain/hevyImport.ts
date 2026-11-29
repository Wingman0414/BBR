/**
 * Reads a workout history CSV exported from Hevy (Settings › Export & import data › Export workouts)
 * and turns it into BBR workouts. Framework-free.
 *
 * Format (one row per set): title, start_time, end_time, description, exercise_title, superset_id,
 * exercise_notes, set_index, set_type, weight_lbs | weight_kg, reps, distance_miles | distance_km,
 * duration_seconds, rpe. Dates look like "15 Jul 2026, 09:52" in the phone's local time.
 */
import { csvRecords } from './csv';
import type { Equip, Exercise, ExerciseKind } from './exercises';
import type { LoggedSet, SetType, WorkoutExercise } from './training';

export interface ImportedWorkout {
  name: string;
  startedAt: number;
  finishedAt?: number;
  notes: string;
  exercises: { title: string; supersetId?: string; notes?: string; sets: LoggedSet[] }[];
}

export interface HevyParse {
  workouts: ImportedWorkout[];
  /** Every exercise name in the file, with how it is measured and how many sets use it. */
  exerciseTitles: { title: string; kind: ExerciseKind; sets: number }[];
  /** Rows that could not be read (bad date, no exercise). */
  skippedRows: number;
}

const LB = 0.45359237;
const MILE = 1609.344;
const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

/** "15 Jul 2026, 09:52" (local time), or an ISO date. NaN when unreadable. */
export function parseHevyDate(s: string): number {
  const m = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4}),? (\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s.trim());
  if (m) {
    const mon = MONTHS[m[2]!.toLowerCase()];
    if (mon === undefined) return NaN;
    return new Date(Number(m[3]), mon, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6] ?? 0)).getTime();
  }
  return s.trim() ? Date.parse(s) : NaN;
}

const num = (s: string | undefined): number | undefined => {
  if (s === undefined || s.trim() === '') return undefined;
  const v = Number(s);
  return Number.isFinite(v) ? v : undefined;
};
const r2 = (v: number) => Math.round(v * 100) / 100;

const SET_TYPE: Record<string, SetType> = { warmup: 'warmup', dropset: 'drop', normal: 'normal', failure: 'normal' };

export function parseHevyCsv(text: string): HevyParse {
  const rows = csvRecords(text);
  const byKey = new Map<string, ImportedWorkout>();
  const titles = new Map<string, { kinds: Set<ExerciseKind>; sets: number }>();
  let skippedRows = 0;
  for (const r of rows) {
    const startedAt = parseHevyDate(r.start_time ?? '');
    const title = r.exercise_title ?? '';
    if (!Number.isFinite(startedAt) || !title) {
      skippedRows++;
      continue;
    }
    const name = r.title || 'Workout';
    const key = `${startedAt}|${name}`;
    let w = byKey.get(key);
    if (!w) {
      const end = parseHevyDate(r.end_time ?? '');
      w = { name, startedAt, finishedAt: Number.isFinite(end) && end >= startedAt ? end : undefined, notes: r.description ?? '', exercises: [] };
      byKey.set(key, w);
    }
    const supersetId = r.superset_id || undefined;
    // A new block starts when the exercise changes; the same exercise later in the workout is its own block.
    let ex = w.exercises[w.exercises.length - 1];
    if (!ex || ex.title !== title || (r.set_index === '0' && ex.sets.length > 0)) {
      ex = { title, supersetId, notes: r.exercise_notes || undefined, sets: [] };
      w.exercises.push(ex);
    }
    const kg = num(r.weight_kg) ?? (num(r.weight_lbs) !== undefined ? num(r.weight_lbs)! * LB : undefined);
    const m = num(r.distance_km) !== undefined ? num(r.distance_km)! * 1000 : num(r.distance_miles) !== undefined ? num(r.distance_miles)! * MILE : undefined;
    const set: LoggedSet = { type: SET_TYPE[(r.set_type ?? 'normal').toLowerCase()] ?? 'normal', done: true, doneAt: startedAt };
    if (kg !== undefined) set.weightKg = r2(kg);
    const reps = num(r.reps);
    if (reps !== undefined) set.reps = Math.round(reps);
    if (m !== undefined) set.distanceM = Math.round(m);
    const dur = num(r.duration_seconds);
    if (dur !== undefined) set.durationSec = Math.round(dur);
    const rpe = num(r.rpe);
    if (rpe !== undefined) set.rpe = rpe;
    ex.sets.push(set);

    const kind: ExerciseKind = m !== undefined ? 'distance' : kg !== undefined && kg > 0 ? 'weight' : reps !== undefined ? 'reps' : dur !== undefined ? 'time' : 'reps';
    const t = titles.get(title) ?? { kinds: new Set<ExerciseKind>(), sets: 0 };
    t.kinds.add(kind);
    t.sets++;
    titles.set(title, t);
  }
  const order: ExerciseKind[] = ['distance', 'weight', 'time', 'reps'];
  return {
    workouts: [...byKey.values()].sort((a, b) => a.startedAt - b.startedAt),
    exerciseTitles: [...titles.entries()].map(([title, t]) => ({ title, kind: order.find((k) => t.kinds.has(k)) ?? 'reps', sets: t.sets })).sort((a, b) => b.sets - a.sets),
    skippedRows,
  };
}

/** Lowercase, no punctuation or spaces, common spelling differences folded. */
function squash(s: string): string {
  return s
    .toLowerCase()
    .replace(/\bbiceps?\b\s*(?=curl)/g, '')
    .replace(/\btriceps?\b/g, 'triceps')
    .replace(/\bdumbbells?\b/g, 'dumbbell')
    .replace(/\bez[- ]?bar\b/g, 'ez bar')
    .replace(/\bsmith\b(?! machine)/g, 'smith machine')
    .replace(/[^a-z0-9]/g, '')
    .replace(/s$/, '');
}

/** Name and equipment for "Name (Equipment)". */
function split(s: string): { base: string; equip: string } {
  const m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(s);
  return m ? { base: squash(m[1]!), equip: squash(m[2]!) } : { base: squash(s), equip: '' };
}

/** Names Hevy and BBR spell differently, as squashed keys. */
const ALIASES: Record<string, string> = {
  squatbarbell: 'backsquatbarbell',
  bentoverrowbarbell: 'bentoverrowbarbell',
  dumbbellrow: 'onearmrowdumbbell',
  romaniandeadliftbarbell: 'romaniandeadliftbarbell',
  inclinebenchpressdumbbell: 'inclinepressdumbbell',
  chestflydumbbell: 'flydumbbell',
  shoulderpressbarbell: 'overheadpressbarbell',
  overheadpressdumbbell: 'shoulderpressdumbbell',
  triceppushdown: 'tricepspushdowncable',
  tricepspushdown: 'tricepspushdowncable',
  tricepsropepushdown: 'ropepushdowncable',
  seatedcablerowvgripcable: 'seatedrowcable',
  seatedcablerowbargripcable: 'seatedrowcablestraightbar',
  seatedcablerow: 'seatedrowcable',
  legpressmachine: 'legpressmachine',
  legextensionmachine: 'legextensionmachine',
  runningtreadmill: 'treadmill',
  treadmill: 'treadmill',
};

/** Best BBR exercise for a Hevy exercise name, or undefined when there is no confident match. */
export function matchExercise(title: string, library: Exercise[]): Exercise | undefined {
  const byKey = new Map<string, Exercise>();
  for (const x of library) if (!byKey.has(squash(x.name))) byKey.set(squash(x.name), x);
  const key = squash(title);
  const direct = byKey.get(ALIASES[key] ?? key) ?? byKey.get(key);
  if (direct) return direct;
  const { base, equip } = split(title);
  // Same movement and equipment, written differently, e.g. "Pull Up" and "Pull-up".
  const sameBase = library.filter((x) => split(x.name).base === base);
  if (equip) {
    const withEquip = sameBase.find((x) => split(x.name).equip === equip || squash(x.equipment) === equip);
    if (withEquip) return withEquip;
  }
  if (sameBase.length === 1 && (!equip || sameBase[0]!.equipment === 'bodyweight')) return sameBase[0];
  return undefined;
}

const EQUIP_WORDS: [RegExp, Equip][] = [
  [/barbell|ez bar|trap bar/i, 'barbell'],
  [/dumbbell/i, 'dumbbell'],
  [/machine|smith/i, 'machine'],
  [/cable/i, 'cable'],
  [/kettlebell/i, 'kettlebell'],
  [/band/i, 'band'],
  [/bodyweight|weighted|assisted/i, 'bodyweight'],
];

/** A custom BBR exercise for a Hevy name with no match. The muscle is a guess the user can change later. */
export function customFromTitle(title: string, kind: ExerciseKind): Omit<Exercise, 'id'> {
  const equipment = EQUIP_WORDS.find(([re]) => re.test(title))?.[1] ?? (kind === 'weight' ? 'other' : 'bodyweight');
  return { name: title, primary: kind === 'distance' ? 'cardio' : 'full body', secondary: [], equipment, kind, custom: true };
}

/** Turns an imported workout into BBR workout exercises, given each title's exercise id. */
export function toWorkoutExercises(w: ImportedWorkout, idFor: (title: string) => string): WorkoutExercise[] {
  const groups = new Map<string, number>();
  return w.exercises.map((e) => {
    let supersetGroup: number | undefined;
    if (e.supersetId) {
      if (!groups.has(e.supersetId)) groups.set(e.supersetId, groups.size + 1);
      supersetGroup = groups.get(e.supersetId);
    }
    return { exerciseId: idFor(e.title), restSec: 120, supersetGroup, notes: e.notes, sets: e.sets };
  });
}
