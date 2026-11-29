/** Water goal limits, in ml: 1 L to 6 L (about 34 to 203 fl oz). */
export const WATER_MIN_ML = 1000;
export const WATER_MAX_ML = 6000;
/** Used when there is no goal and no estimate yet. */
export const WATER_DEFAULT_ML = 2500;
export const GALLON_ML = 3785;

interface WaterProfile {
  waterGoalMl?: number | null;
  targets: { waterMl: number } | null;
}

/** The day's water goal: the user's own goal, else the setup estimate, else 2.5 L. */
export function waterGoal(p: WaterProfile | null | undefined): number {
  return p?.waterGoalMl ?? p?.targets?.waterMl ?? WATER_DEFAULT_ML;
}

/** Why a water goal can't be used, or null when it is fine. */
export function waterGoalProblem(ml: number): string | null {
  if (!Number.isFinite(ml) || ml < WATER_MIN_ML) return 'Pick at least 1 litre (34 fl oz).';
  if (ml > WATER_MAX_ML) return 'Keep it at 6 litres (203 fl oz) or less. Very large amounts of water can be harmful.';
  return null;
}
