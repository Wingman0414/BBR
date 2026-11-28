/** Body measurements and progress photo helpers, framework-free. Lengths are stored in centimetres. */
import { cmToIn, inToCm, round, type UnitSystem } from './units';

export type MeasureSite = 'neck' | 'chest' | 'waist' | 'hips' | 'arm' | 'thigh' | 'calf';
export const SITES: MeasureSite[] = ['waist', 'hips', 'chest', 'neck', 'arm', 'thigh', 'calf'];
export const SITE_LABEL: Record<MeasureSite, string> = { neck: 'Neck', chest: 'Chest', waist: 'Waist', hips: 'Hips', arm: 'Arm', thigh: 'Thigh', calf: 'Calf' };
export const SITE_HINT: Record<MeasureSite, string> = {
  neck: 'Just below the Adam’s apple',
  chest: 'Across the nipples, arms relaxed',
  waist: 'At the navel, relaxed, after breathing out',
  hips: 'Widest point of the hips and glutes',
  arm: 'Widest point of the upper arm, relaxed',
  thigh: 'Widest point of the upper thigh',
  calf: 'Widest point of the calf',
};

export interface MeasurementLike {
  day: string;
  site: MeasureSite;
  cm: number;
}

export const lengthUnit = (u: UnitSystem) => (u === 'metric' ? 'cm' : 'in');
export const cmToInput = (cm: number, u: UnitSystem) => (u === 'metric' ? round(cm, 1) : round(cmToIn(cm), 1));
export const inputToCm = (v: number, u: UnitSystem) => (u === 'metric' ? v : inToCm(v));
export const formatLength = (cm: number, u: UnitSystem) => `${cmToInput(cm, u)} ${lengthUnit(u)}`;

/** Plausible range per entry, to catch typos (e.g. 800 instead of 80). */
export const LENGTH_RANGE_CM = { min: 10, max: 250 };

export interface SiteSummary {
  site: MeasureSite;
  latest: MeasurementLike;
  /** Change from the first entry, in cm. Null with only one entry. */
  sinceFirst: number | null;
  /** Change from the latest entry at least 28 days older, in cm. */
  since4Weeks: number | null;
  count: number;
}

/** Latest value per site with changes, in the order of SITES. The same day keeps its last entry. */
export function summarize(entries: MeasurementLike[]): SiteSummary[] {
  const out: SiteSummary[] = [];
  for (const site of SITES) {
    const list = entries.filter((e) => e.site === site).sort((a, b) => a.day.localeCompare(b.day));
    if (!list.length) continue;
    const latest = list[list.length - 1]!;
    const first = list[0]!;
    const cutoff = Date.parse(latest.day) - 28 * 864e5;
    const older = [...list].reverse().find((e) => Date.parse(e.day) <= cutoff);
    out.push({
      site,
      latest,
      sinceFirst: list.length > 1 && first.day !== latest.day ? round(latest.cm - first.cm, 1) : null,
      since4Weeks: older ? round(latest.cm - older.cm, 1) : null,
      count: list.length,
    });
  }
  return out;
}

/** "−1.2 cm", "+0.4 in", "no change". */
export function changeText(cm: number, u: UnitSystem): string {
  const v = cmToInput(Math.abs(cm), u);
  if (v === 0) return 'no change';
  return `${cm > 0 ? '+' : '−'}${v} ${lengthUnit(u)}`;
}

export type Pose = 'front' | 'side' | 'back' | 'other';
export const POSES: Pose[] = ['front', 'side', 'back', 'other'];
export const POSE_LABEL: Record<Pose, string> = { front: 'Front', side: 'Side', back: 'Back', other: 'Other' };

/** Fit an image inside `max` pixels on its longest side, never upscaling. */
export function fitSize(w: number, h: number, max: number): { w: number; h: number } {
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * scale), h: Math.round(h * scale) };
}
