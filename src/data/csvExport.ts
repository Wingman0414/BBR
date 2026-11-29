import { db } from './db';
import { allExercises } from './training';
import { checkInsCsv, diaryCsv, measurementsCsv, weightCsv, workoutsCsv } from '../domain/csvExport';

export type CsvDataset = 'workouts' | 'food' | 'weight' | 'measurements' | 'checkins';

export const CSV_LABEL: Record<CsvDataset, string> = {
  workouts: 'Workouts (one row per set)',
  food: 'Food diary (one row per food)',
  weight: 'Body weight',
  measurements: 'Measurements',
  checkins: 'Check-ins',
};

/** Builds one CSV file from this device's data. */
export async function buildCsv(which: CsvDataset): Promise<{ name: string; text: string; rows: number }> {
  const stamp = new Date().toISOString().slice(0, 10);
  const lines = (t: string) => t.split('\r\n').length - 2;
  let text: string;
  if (which === 'workouts') {
    const [ws, lib] = await Promise.all([db.workouts.where('status').equals('done').toArray(), allExercises()]);
    const names = new Map(lib.map((x) => [x.id, x.name]));
    text = workoutsCsv(ws, (id) => names.get(id) ?? id);
  } else if (which === 'food') text = diaryCsv(await db.diary.toArray());
  else if (which === 'weight') text = weightCsv(await db.weight.toArray());
  else if (which === 'measurements') text = measurementsCsv(await db.measurements.toArray());
  else text = checkInsCsv(await db.checkIns.toArray());
  return { name: `bbr-${which}-${stamp}.csv`, text, rows: lines(text) };
}
