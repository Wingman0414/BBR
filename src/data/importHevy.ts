import { db, type Workout } from './db';
import { allExercises, saveCustomExercise } from './training';
import { localDay } from '../domain/dates';
import { customFromTitle, matchExercise, toWorkoutExercises, type HevyParse } from '../domain/hevyImport';
import type { ExerciseKind } from '../domain/exercises';

/** What to do with each exercise name: use a BBR exercise, or create a custom one. */
export type ExerciseChoice = { use: string } | { create: true };

export interface ImportPlan {
  choices: Record<string, ExerciseChoice>;
  /** Workouts already in BBR (same start time) are skipped. */
  duplicates: number;
  fresh: number;
}

/** Suggests a mapping for every exercise name and counts workouts already in BBR. */
export async function planImport(parsed: HevyParse): Promise<ImportPlan> {
  const lib = await allExercises();
  const choices: Record<string, ExerciseChoice> = {};
  for (const t of parsed.exerciseTitles) {
    const m = matchExercise(t.title, lib);
    choices[t.title] = m ? { use: m.id } : { create: true };
  }
  const existing = new Set((await db.workouts.toArray()).map((w) => w.startedAt));
  const duplicates = parsed.workouts.filter((w) => existing.has(w.startedAt)).length;
  return { choices, duplicates, fresh: parsed.workouts.length - duplicates };
}

/** Adds the workouts. Returns the batch id and how many were added. */
export async function runImport(parsed: HevyParse, choices: Record<string, ExerciseChoice>): Promise<{ batch: string; added: number; created: number }> {
  const batch = `hevy-${Date.now()}`;
  const kinds = new Map<string, ExerciseKind>(parsed.exerciseTitles.map((t) => [t.title, t.kind]));
  const ids = new Map<string, string>();
  let created = 0;
  // Reuse a custom exercise with the same name from an earlier import.
  const customs = await db.customExercises.toArray();
  for (const [title, c] of Object.entries(choices)) {
    if ('use' in c) ids.set(title, c.use);
    else {
      const same = customs.find((x) => x.name.toLowerCase() === title.toLowerCase());
      if (same) ids.set(title, same.id);
      else {
        ids.set(title, await saveCustomExercise(customFromTitle(title, kinds.get(title) ?? 'reps')));
        created++;
      }
    }
  }
  const existing = new Set((await db.workouts.toArray()).map((w) => w.startedAt));
  const rows: Workout[] = parsed.workouts
    .filter((w) => !existing.has(w.startedAt))
    .map((w) => ({
      name: w.name,
      status: 'done',
      startedAt: w.startedAt,
      finishedAt: w.finishedAt ?? w.startedAt,
      day: localDay(new Date(w.startedAt)),
      exercises: toWorkoutExercises(w, (t) => ids.get(t)!),
      notes: w.notes,
      importBatch: batch,
    }));
  await db.workouts.bulkAdd(rows);
  return { batch, added: rows.length, created };
}

/** Imports done so far, newest first. */
export async function importBatches(): Promise<{ batch: string; count: number; at: number }[]> {
  const map = new Map<string, number>();
  for (const w of await db.workouts.toArray()) if (w.importBatch) map.set(w.importBatch, (map.get(w.importBatch) ?? 0) + 1);
  return [...map.entries()].map(([batch, count]) => ({ batch, count, at: Number(batch.split('-')[1]) })).sort((a, b) => b.at - a.at);
}

/** Removes every workout from one import. Custom exercises it created are kept. */
export async function undoImport(batch: string): Promise<number> {
  const ids = (await db.workouts.toArray()).filter((w) => w.importBatch === batch).map((w) => w.id!);
  await db.workouts.bulkDelete(ids);
  return ids.length;
}
