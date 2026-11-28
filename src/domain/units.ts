export type UnitSystem = 'metric' | 'imperial';

const LB_PER_KG = 2.2046226218;
const CM_PER_IN = 2.54;
const ML_PER_FL_OZ = 29.5735295625;

export const kgToLb = (kg: number) => kg * LB_PER_KG;
export const lbToKg = (lb: number) => lb / LB_PER_KG;
export const cmToIn = (cm: number) => cm / CM_PER_IN;
export const inToCm = (inches: number) => inches * CM_PER_IN;
export const mlToFlOz = (ml: number) => ml / ML_PER_FL_OZ;

/** Round to a fixed number of decimals without floating noise. */
export function round(value: number, decimals = 0): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/** Body weight shown in the user's units, e.g. "82.4 kg" or "181.7 lb". */
export function formatWeight(kg: number, system: UnitSystem): string {
  return system === 'metric' ? `${round(kg, 1)} kg` : `${round(kgToLb(kg), 1)} lb`;
}

/** Convert a typed weight in the user's units back to kilograms for storage. */
export function weightInputToKg(value: number, system: UnitSystem): number {
  return system === 'metric' ? value : lbToKg(value);
}

export function kgToWeightInput(kg: number, system: UnitSystem): number {
  return system === 'metric' ? round(kg, 1) : round(kgToLb(kg), 1);
}

export function formatHeight(cm: number, system: UnitSystem): string {
  if (system === 'metric') return `${round(cm)} cm`;
  const totalIn = Math.round(cmToIn(cm));
  return `${Math.floor(totalIn / 12)} ft ${totalIn % 12} in`;
}

export function formatVolume(ml: number, system: UnitSystem): string {
  if (system === 'metric') return ml >= 1000 ? `${round(ml / 1000, 2)} L` : `${round(ml)} ml`;
  return `${round(mlToFlOz(ml))} fl oz`;
}

export const formatKcal = (kcal: number) => `${Math.round(kcal).toLocaleString('en-US')} kcal`;
