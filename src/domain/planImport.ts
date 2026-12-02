/**
 * v0.9f: build a routine from a pasted plan (for example a table copied from a chat or a note).
 * Everything runs on the device. Matching a pasted name to the exercise library is a guess, so the
 * person always reviews the matches before anything is added.
 */
import type { Equip, Exercise, ExerciseKind, Muscle } from './exercises';
import type { PlannedSet } from './training';

export interface PlanRow {
  /** The exercise name as pasted. */
  name: string;
  sets: number;
  repsMin?: number;
  repsMax?: number;
  durationSec?: number;
  /** The pasted "primary target" text, if any. */
  target?: string;
}

export interface ParsedPlan {
  /** A heading such as "Monday — Chest & Back", if the paste had one. */
  title?: string;
  rows: PlanRow[];
}

const MAX_SETS = 20;
const MAX_ROWS = 40;

const num = (s: string) => Number.parseInt(s, 10);

/** Reads "8–12", "10", "8-12 reps", "30s", "45 sec", "1 min". */
function readReps(cell: string): Pick<PlanRow, 'repsMin' | 'repsMax' | 'durationSec'> | null {
  const c = cell.trim().toLowerCase();
  const time = /^(\d+)\s*(s|sec|secs|seconds|min|mins|minutes)\b/.exec(c);
  if (time) return { durationSec: num(time[1]!) * (time[2]!.startsWith('m') ? 60 : 1) };
  const range = /^(\d+)\s*(?:[-–—]|to)\s*(\d+)/.exec(c);
  if (range) {
    const a = num(range[1]!);
    const b = num(range[2]!);
    return a > 0 && b > 0 ? { repsMin: Math.min(a, b), repsMax: Math.max(a, b) } : null;
  }
  const one = /^(\d+)\b/.exec(c);
  if (one && num(one[1]!) > 0) return { repsMin: num(one[1]!), repsMax: num(one[1]!) };
  return null;
}

const clean = (s: string) => s.replace(/\*\*|__|`/g, '').replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim();

/** One line: a table row (tabs, pipes or wide spaces) or a sentence like "Lat pulldown 3x8-12". */
function readLine(line: string): PlanRow | null {
  const text = clean(line);
  if (!text || /^\|?\s*:?-{3,}/.test(text)) return null;
  const cells = (text.includes('\t') ? text.split('\t') : text.includes('|') ? text.split('|') : text.split(/\s{2,}/)).map((c) => clean(c)).filter(Boolean);

  if (cells.length >= 3) {
    // Name first, then the first whole number is sets and the next readable cell is reps.
    const [name, ...rest] = cells;
    const setsAt = rest.findIndex((c) => /^\d+$/.test(c));
    if (setsAt >= 0) {
      const reps = rest[setsAt + 1] ? readReps(rest[setsAt + 1]!) : null;
      const sets = num(rest[setsAt]!);
      if (reps && sets > 0 && /[a-z]/i.test(name!)) {
        const target = rest.slice(setsAt + 2).join(', ').trim();
        return { name: name!, sets: Math.min(sets, MAX_SETS), ...reps, ...(target ? { target } : {}) };
      }
    }
  }

  // "Name 3 x 8-12", "Name: 3 sets of 10", "Name — 3×30s".
  const m = /^(.*?[a-z)].*?)[\s:–—-]+(\d+)\s*(?:x|×|sets?\s*(?:of|x|×)?)\s*(.+)$/i.exec(text);
  if (m) {
    const reps = readReps(m[3]!);
    const sets = num(m[2]!);
    if (reps && sets > 0) return { name: m[1]!.replace(/[\s:–—-]+$/, '').trim(), sets: Math.min(sets, MAX_SETS), ...reps };
  }
  return null;
}

export function parsePlan(text: string): ParsedPlan {
  const rows: PlanRow[] = [];
  let title: string | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const row = readLine(raw);
    if (row) {
      if (rows.length < MAX_ROWS) rows.push(row);
      continue;
    }
    const line = clean(raw).replace(/^#+\s*/, '');
    // The first short line before any exercise, without numbers or table cells, is the heading.
    if (!title && rows.length === 0 && line && line.length <= 60 && !/\t|\|/.test(raw) && !/\d/.test(line) && !/^(exercise|i'?d|here)/i.test(line)) title = line;
  }
  return { title, rows };
}

/* ---------- matching a pasted name to the library ---------- */

const SYNONYMS: Record<string, string> = {
  db: 'dumbbell', dbs: 'dumbbell', dumbbells: 'dumbbell', bb: 'barbell', kb: 'kettlebell',
  pulldowns: 'pulldown', 'pull-down': 'pulldown', rows: 'row', presses: 'press', flyes: 'fly', flies: 'fly', flye: 'fly',
  raises: 'raise', curls: 'curl', extensions: 'extension', shrugs: 'shrug', squats: 'squat', lunges: 'lunge',
  pec: 'chest', 'y-raise': 'y raise', 'single-arm': 'single arm', 'one-arm': 'single arm', one: 'single',
};
const NOISE = new Set(['the', 'a', 'an', 'with', 'on', 'of', 'and', 'grip', 'machine', 'cable', 'dumbbell', 'barbell', 'smith']);
/** Small changes to a lift (grip, angle) that count for less when they are missing from the library name. */
const MODIFIERS = new Set(['low', 'high', 'neutral', 'wide', 'close', 'narrow', 'supported', 'standing', 'seated', 'lying', 'single', 'arm', 'reverse', 'underhand', 'overhand']);
const EQUIP_WORDS: Record<string, Equip> = { smith: 'machine', machine: 'machine', cable: 'cable', dumbbell: 'dumbbell', barbell: 'barbell', kettlebell: 'kettlebell', band: 'band', bodyweight: 'bodyweight' };

function words(s: string): string[] {
  return s
    .toLowerCase()
    // Direction matters: a high-to-low fly is not a low-to-high fly.
    .replace(/high[\s-]*to[\s-]*low/g, 'hightolow')
    .replace(/low[\s-]*to[\s-]*high/g, 'lowtohigh')
    .replace(/[()[\],.:;/]/g, ' ')
    .replace(/[–—]/g, ' ')
    .split(/\s+/)
    .flatMap((w) => (SYNONYMS[w] ?? w).split(/[\s-]+/))
    .map((w) => (w === 'arm' ? 'arm' : w))
    .filter(Boolean);
}

/** Equipment named in the pasted text, if any. */
export function equipmentIn(name: string): Equip | undefined {
  const ws = words(name);
  if (ws.includes('smith')) return 'machine';
  for (const w of ws) if (EQUIP_WORDS[w]) return EQUIP_WORDS[w];
  return undefined;
}

/** How well a library exercise fits a pasted name, 0 to 1. */
export function matchScore(pasted: string, ex: Exercise): number {
  const q = words(pasted);
  const target = new Set(words(`${ex.name} ${ex.id.replace(/-/g, ' ')}`));
  const core = q.filter((w) => !NOISE.has(w));
  if (core.length === 0) return 0;
  const weight = (w: string) => (MODIFIERS.has(w) ? 0.3 : 1);
  const hit = (w: string) => target.has(w) || (w.length > 4 && [...target].some((t) => t.startsWith(w.slice(0, 5))));
  let score = core.filter(hit).reduce((a, w) => a + weight(w), 0) / core.reduce((a, w) => a + weight(w), 0);
  // Extra words in the library name that the paste does not have count a little against it.
  const extra = [...target].filter((t) => !NOISE.has(t) && !q.includes(t)).length;
  score -= Math.min(0.3, extra * 0.04);
  // Equipment must agree when the paste names one; Smith machine is its own thing.
  const eq = equipmentIn(pasted);
  if (eq && ex.equipment !== eq) score -= 0.5;
  if (q.includes('smith') !== target.has('smith')) score -= 0.3;
  return Math.max(0, Math.min(1, score));
}

/** Best library matches for a pasted name, best first. */
export function matchExercises(pasted: string, list: Exercise[], limit = 5): { exercise: Exercise; score: number }[] {
  return list
    .map((exercise) => ({ exercise, score: matchScore(pasted, exercise) }))
    .filter((m) => m.score > 0.2)
    .sort((a, b) => b.score - a.score || a.exercise.name.length - b.exercise.name.length)
    .slice(0, limit);
}

/** Below this a match is not picked for you; you choose or make a custom exercise. */
export const SURE_MATCH = 0.75;

const TARGET_MUSCLE: [RegExp, Muscle][] = [
  [/chest|pec/i, 'chest'],
  [/lat|teres/i, 'lats'],
  [/trap|rhomboid|rear delt|upper back|mid(dle)? back/i, 'upper back'],
  [/lower back|erector/i, 'lower back'],
  [/shoulder|delt/i, 'shoulders'],
  [/bicep/i, 'biceps'],
  [/tricep/i, 'triceps'],
  [/forearm|grip/i, 'forearms'],
  [/quad/i, 'quads'],
  [/hamstring/i, 'hamstrings'],
  [/glute/i, 'glutes'],
  [/calf|calves/i, 'calves'],
  [/core|abs|oblique/i, 'core'],
];

/** Main muscle for a new custom exercise, from the pasted target, else the name. */
export function guessMuscle(row: PlanRow): Muscle {
  for (const text of [row.target ?? '', row.name]) for (const [re, m] of TARGET_MUSCLE) if (re.test(text)) return m;
  return 'full body';
}

/** Planned sets for a pasted row, shaped for the exercise kind. */
export function plannedSets(row: PlanRow, kind: ExerciseKind): PlannedSet[] {
  return Array.from({ length: row.sets }, () => {
    if (kind === 'time') return { type: 'normal' as const, durationSec: row.durationSec ?? 60 };
    if (kind === 'distance') return { type: 'normal' as const };
    return row.repsMin ? { type: 'normal' as const, repsMin: row.repsMin, repsMax: row.repsMax ?? row.repsMin } : { type: 'normal' as const };
  });
}
