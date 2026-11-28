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

/** One set as text, e.g. "60 kg × 8", "12 reps" or "45 s". */
export function formatSet(s: { weightKg?: number; reps?: number; durationSec?: number }, kind: 'weight' | 'reps' | 'time', units: UnitSystem): string {
  if (kind === 'time') return `${s.durationSec ?? 0} s`;
  if (kind === 'reps' || !s.weightKg) return `${s.reps ?? 0} reps`;
  return `${formatLoad(s.weightKg, units)} × ${s.reps ?? 0}`;
}
