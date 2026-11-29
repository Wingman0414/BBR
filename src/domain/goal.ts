/**
 * Goal weight: how far there is to go and, from the recent trend, roughly when it could be reached.
 * Framework-free. A projection is an estimate from the last 4 weeks of the 7-day average, never a promise.
 */
import { SAFETY } from './targets';
import { sevenDayAverage, weeklyChange, type WeightPoint } from './trend';

/** Lowest BMI a goal can be set at here. Below a BMI of 18.5 is classed as underweight. */
export const MIN_GOAL_BMI = 18.5;

/** Why a goal weight cannot be saved, or null when it can. */
export function goalProblem(goalKg: number, heightCm: number | null): string | null {
  if (!(goalKg >= 30 && goalKg <= 300)) return 'Enter a weight between 30 and 300 kg (66 and 660 lb).';
  if (heightCm) {
    const bmi = goalKg / (heightCm / 100) ** 2;
    if (bmi < MIN_GOAL_BMI) {
      return `That goal is below a BMI of ${MIN_GOAL_BMI} for your height, which is classed as underweight, so BBR won't set it. A doctor or dietitian can help you choose a goal that fits you.`;
    }
  }
  return null;
}

export type Projection =
  | { kind: 'reached'; currentKg: number; toGoKg: number }
  | { kind: 'eta'; currentKg: number; toGoKg: number; perWeekKg: number; weeks: number; date: string; fasterThanSafe: boolean }
  | { kind: 'too-far'; currentKg: number; toGoKg: number; perWeekKg: number }
  | { kind: 'not-toward'; currentKg: number; toGoKg: number; perWeekKg: number }
  | { kind: 'no-trend'; currentKg: number; toGoKg: number }
  | { kind: 'no-data' };

/** Within this many kg counts as at the goal. */
const AT_GOAL_KG = 0.5;
/** Slower than this per week counts as holding steady. */
const STEADY_KG = 0.05;

export function projectGoal(weights: WeightPoint[], goalKg: number, today: string): Projection {
  const trend = sevenDayAverage(weights);
  const last = trend[trend.length - 1];
  if (!last) return { kind: 'no-data' };
  const currentKg = last.kg;
  const toGoKg = goalKg - currentKg; // negative = to lose
  if (Math.abs(toGoKg) <= AT_GOAL_KG) return { kind: 'reached', currentKg, toGoKg };
  const perWeekKg = weeklyChange(weights);
  if (perWeekKg === null) return { kind: 'no-trend', currentKg, toGoKg };
  if (Math.abs(perWeekKg) < STEADY_KG || Math.sign(perWeekKg) !== Math.sign(toGoKg)) return { kind: 'not-toward', currentKg, toGoKg, perWeekKg };
  const weeks = toGoKg / perWeekKg;
  if (weeks > 104) return { kind: 'too-far', currentKg, toGoKg, perWeekKg };
  const d = new Date(`${today}T12:00:00`);
  d.setDate(d.getDate() + Math.round(weeks * 7));
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const pct = (Math.abs(perWeekKg) / currentKg) * 100;
  const fasterThanSafe = perWeekKg < 0 ? pct > SAFETY.maxLossPctPerWeek : pct > SAFETY.maxGainPctPerWeek;
  return { kind: 'eta', currentKg, toGoKg, perWeekKg, weeks, date, fasterThanSafe };
}
