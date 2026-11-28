import { kgToLb, lbToKg, round, type UnitSystem } from './units';

/** Weight for a field in the user's units. */
export const toDisplay = (kg: number | undefined, units: UnitSystem) => (kg === undefined ? undefined : units === 'metric' ? round(kg, 2) : round(kgToLb(kg), 1));
export const fromDisplay = (v: number | undefined, units: UnitSystem) => (v === undefined ? undefined : units === 'metric' ? v : lbToKg(v));
/** Smallest usual jump: 2.5 kg or 5 lb. */
export const incrementKg = (units: UnitSystem) => (units === 'metric' ? 2.5 : lbToKg(5));
export const unitLabel = (units: UnitSystem) => (units === 'metric' ? 'kg' : 'lb');
export function formatLoad(kg: number | undefined, units: UnitSystem): string {
  if (!kg) return '';
  return `${toDisplay(kg, units)} ${unitLabel(units)}`;
}

const M_PER_MI = 1609.344;
/** Distance for a field in the user's units: km or mi. */
export const distToDisplay = (m: number | undefined, units: UnitSystem) => (m === undefined ? undefined : round(units === 'metric' ? m / 1000 : m / M_PER_MI, 2));
export const distFromDisplay = (v: number | undefined, units: UnitSystem) => (v === undefined ? undefined : units === 'metric' ? v * 1000 : v * M_PER_MI);
export const distLabel = (units: UnitSystem) => (units === 'metric' ? 'km' : 'mi');

/** 75 -> "1:15", 3725 -> "1:02:05". */
export function clock(sec: number | undefined): string {
  const t = Math.max(0, Math.round(sec ?? 0));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

/** "1:15" -> 75, "1:02:05" -> 3725; a plain number is read in `plain` units. */
export function parseClock(text: string, plain: 'sec' | 'min'): number | undefined {
  const t = text.trim();
  if (!t) return undefined;
  if (/^\d+(\.\d+)?$/.test(t)) return Math.round(Number(t) * (plain === 'min' ? 60 : 1));
  if (!/^\d+(:\d{1,2}){1,2}$/.test(t)) return undefined;
  return t.split(':').map(Number).reduce((a, n) => a * 60 + n, 0);
}

/** One set as text, e.g. "60 kg × 8", "12 reps", "1:00" or "0.5 mi in 10:00". */
export function formatSet(s: { weightKg?: number; reps?: number; durationSec?: number; distanceM?: number }, kind: 'weight' | 'reps' | 'time' | 'distance', units: UnitSystem): string {
  if (kind === 'time') return clock(s.durationSec);
  if (kind === 'distance') return `${distToDisplay(s.distanceM ?? 0, units)} ${distLabel(units)}${s.durationSec ? ` in ${clock(s.durationSec)}` : ''}`;
  if (kind === 'reps' || !s.weightKg) return `${s.reps ?? 0} reps`;
  return `${formatLoad(s.weightKg, units)} × ${s.reps ?? 0}`;
}
