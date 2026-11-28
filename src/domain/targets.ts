/**
 * Nutrition target estimates. Everything here is an estimate and is shown to
 * the user with its method; the user confirms or edits before it is saved.
 */

export type Sex = 'male' | 'female' | 'unspecified';
export type Goal = 'lose' | 'maintain' | 'gain' | 'recomp' | 'performance';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'very';

export interface TargetInputs {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  goal: Goal;
  /** Requested weekly change as % of body weight (positive number). */
  pacePctPerWeek: number;
  trainingDaysPerWeek: number;
}

export interface MacroTargets {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

export interface TargetEstimate {
  bmr: number;
  maintenance: number;
  /** Average daily target across the week. */
  average: MacroTargets;
  trainingDay: MacroTargets;
  restDay: MacroTargets;
  /** Pace actually used after safety limits. */
  pacePctPerWeek: number;
  waterMl: number;
  warnings: string[];
  method: string[];
}

export const SAFETY = {
  maxLossPctPerWeek: 1,
  maxGainPctPerWeek: 0.5,
  kcalFloor: 1200,
  trainingDayExtraKcal: 150,
} as const;

export const ACTIVITY_FACTORS: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
};

const KCAL_PER_KG = 7700;

/** Mifflin-St Jeor. For unspecified sex, the midpoint of the two constants. */
export function bmrMifflin(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const constant = sex === 'male' ? 5 : sex === 'female' ? -161 : -78;
  return base + constant;
}

/** Clamp the requested pace to the safe range for the goal. */
export function safePace(goal: Goal, requested: number): number {
  if (goal === 'lose') return Math.min(Math.max(requested, 0), SAFETY.maxLossPctPerWeek);
  if (goal === 'gain') return Math.min(Math.max(requested, 0), SAFETY.maxGainPctPerWeek);
  return 0;
}

const round10 = (n: number) => Math.round(n / 10) * 10;

function proteinPerKg(goal: Goal): number {
  return goal === 'lose' || goal === 'recomp' ? 2.0 : 1.8;
}

export function macrosFor(kcal: number, weightKg: number, goal: Goal): MacroTargets {
  const proteinG = Math.round(weightKg * proteinPerKg(goal));
  const fatG = Math.round(Math.max((kcal * 0.25) / 9, weightKg * 0.6));
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  const fiberG = Math.round((kcal / 1000) * 14);
  return { kcal, proteinG, carbsG, fatG, fiberG };
}

export function estimateTargets(input: TargetInputs): TargetEstimate {
  const warnings: string[] = [];
  const bmr = bmrMifflin(input.sex, input.weightKg, input.heightCm, input.age);
  const maintenance = bmr * ACTIVITY_FACTORS[input.activity];

  const pace = safePace(input.goal, input.pacePctPerWeek);
  if (pace < input.pacePctPerWeek && (input.goal === 'lose' || input.goal === 'gain')) {
    warnings.push(
      `Pace limited to ${pace}% of body weight per week. Faster changes are not recommended without professional guidance.`,
    );
  }

  const dailyChange = (pace / 100) * input.weightKg * KCAL_PER_KG / 7;
  let avgKcal = maintenance;
  if (input.goal === 'lose') avgKcal = maintenance - dailyChange;
  if (input.goal === 'gain') avgKcal = maintenance + dailyChange;

  if (avgKcal < SAFETY.kcalFloor) {
    warnings.push(`Target raised to the ${SAFETY.kcalFloor} kcal minimum.`);
    avgKcal = SAFETY.kcalFloor;
  }
  avgKcal = round10(avgKcal);

  const t = Math.min(Math.max(Math.round(input.trainingDaysPerWeek), 0), 7);
  let trainingKcal = avgKcal;
  let restKcal = avgKcal;
  if (t > 0 && t < 7) {
    trainingKcal = avgKcal + SAFETY.trainingDayExtraKcal;
    restKcal = round10(avgKcal - (SAFETY.trainingDayExtraKcal * t) / (7 - t));
    if (restKcal < SAFETY.kcalFloor) {
      restKcal = SAFETY.kcalFloor;
      trainingKcal = avgKcal;
    }
  }

  const waterMl = Math.round((input.weightKg * 35) / 250) * 250;

  const method = [
    `Resting energy (Mifflin-St Jeor${input.sex === 'unspecified' ? ', sex not given so the midpoint is used' : ''}): ${Math.round(bmr)} kcal.`,
    `Maintenance = resting energy × ${ACTIVITY_FACTORS[input.activity]} for ${input.activity} activity: ${Math.round(maintenance)} kcal.`,
    input.goal === 'lose' || input.goal === 'gain'
      ? `${input.goal === 'lose' ? 'Deficit' : 'Surplus'} for ${pace}% of body weight a week (about 7,700 kcal per kg): ${Math.round(dailyChange)} kcal a day.`
      : 'No deficit or surplus for this goal.',
    `Protein ${proteinPerKg(input.goal)} g per kg, fat at least 25% of energy, carbohydrate fills the rest, fiber 14 g per 1,000 kcal.`,
    t > 0 && t < 7
      ? `Training days get ${SAFETY.trainingDayExtraKcal} kcal more; rest days less, so the weekly average stays the same.`
      : 'Same target every day.',
    `Water: about 35 ml per kg of body weight.`,
  ];

  return {
    bmr: Math.round(bmr),
    maintenance: Math.round(maintenance),
    average: macrosFor(avgKcal, input.weightKg, input.goal),
    trainingDay: macrosFor(trainingKcal, input.weightKg, input.goal),
    restDay: macrosFor(restKcal, input.weightKg, input.goal),
    pacePctPerWeek: pace,
    waterMl,
    warnings,
    method,
  };
}
