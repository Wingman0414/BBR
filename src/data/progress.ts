import { db, type CheckIn, type Measurement, type ProgressPhoto } from './db';
import type { MeasureSite, Pose } from '../domain/body';
import { fitSize } from '../domain/body';

/** Saves one day's measurements; a site measured again the same day replaces the earlier value. */
export async function saveMeasurements(day: string, values: Partial<Record<MeasureSite, number>>): Promise<number> {
  const entries = Object.entries(values).filter((e): e is [MeasureSite, number] => typeof e[1] === 'number' && e[1] > 0);
  await db.transaction('rw', db.measurements, async () => {
    for (const [site, cm] of entries) {
      await db.measurements.where('day').equals(day).filter((m) => m.site === site).delete();
      await db.measurements.add({ day, site, cm, at: Date.now() });
    }
  });
  return entries.length;
}

export async function deleteMeasurement(id: number): Promise<Measurement | undefined> {
  const m = await db.measurements.get(id);
  await db.measurements.delete(id);
  return m;
}

export async function restoreMeasurement(m: Measurement): Promise<void> {
  await db.measurements.put(m);
}

export async function saveCheckIn(c: Omit<CheckIn, 'at'>): Promise<void> {
  await db.checkIns.put({ ...c, at: Date.now() });
}

export async function deleteCheckIn(day: string): Promise<void> {
  await db.checkIns.delete(day);
}

async function encode(img: CanvasImageSource, w: number, h: number, max: number, quality: number): Promise<{ data: ArrayBuffer; w: number; h: number }> {
  const size = fitSize(w, h, max);
  const canvas = document.createElement('canvas');
  canvas.width = size.w;
  canvas.height = size.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  ctx.drawImage(img, 0, 0, size.w, size.h);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality));
  if (!blob) throw new Error('Could not encode the photo');
  return { data: await blob.arrayBuffer(), ...size };
}

/**
 * Resizes a picked photo and stores it on this device. Drawing it to a canvas and re-encoding
 * keeps the picture upright and drops camera metadata (including location).
 */
export async function addPhoto(file: Blob, day: string, pose: Pose, note = ''): Promise<number> {
  const bitmap = await createImageBitmap(file);
  try {
    const full = await encode(bitmap, bitmap.width, bitmap.height, 1600, 0.85);
    const thumb = await encode(bitmap, bitmap.width, bitmap.height, 360, 0.75);
    return (await db.photos.add({ day, pose, data: full.data, thumb: thumb.data, type: 'image/jpeg', w: full.w, h: full.h, note, at: Date.now() })) as number;
  } finally {
    bitmap.close();
  }
}

export async function updatePhoto(id: number, patch: Partial<Pick<ProgressPhoto, 'day' | 'pose' | 'note'>>): Promise<void> {
  await db.photos.update(id, patch);
}

export async function deletePhoto(id: number): Promise<void> {
  await db.photos.delete(id);
}
