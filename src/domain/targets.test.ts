import { bmrMifflin, combineGoals, estimateTargets, macrosFor, safePace, SAFETY } from './targets';

const base = {
  sex: 'male' as const,
  age: 30,
  heightCm: 180,
  weightKg: 85,
  activity: 'moderate' as const,
  goals: ['lose' as const],
  pacePctPerWeek: 0.5,
  trainingDaysPerWeek: 4,
};

describe('bmrMifflin', () => {
  it('matches the published equation', () => {
    expect(bmrMifflin('male', 85, 180, 30)).toBe(1830);
    expect(bmrMifflin('female', 60, 165, 40)).toBeCloseTo(1270.25);
  });
  it('uses the midpoint when sex is not given', () => {
    expect(bmrMifflin('unspecified', 85, 180, 30)).toBe(1830 - 83);
  });
});

describe('safePace', () => {
  it('caps loss at 1% and gain at 0.5% per week', () => {
    expect(safePace('lose', 2)).toBe(SAFETY.maxLossPctPerWeek);
    expect(safePace('gain', 1)).toBe(SAFETY.maxGainPctPerWeek);
    expect(safePace('lose', 0.5)).toBe(0.5);
  });
  it('ignores pace for goals without a weight change', () => {
    expect(safePace('maintain', 1)).toBe(0);
    expect(safePace('recomp', 1)).toBe(0);
  });
});

describe('estimateTargets', () => {
  it('produces a deficit, training and rest days with the same weekly average', () => {
    const e = estimateTargets(base);
    expect(e.bmr).toBe(1830);
    expect(e.maintenance).toBe(2837);
    expect(e.average.kcal).toBe(2370);
    expect(e.trainingDay.kcal).toBe(2410);
    expect(e.restDay.kcal).toBe(2310);
    expect(e.trainingDay.kcal - e.restDay.kcal).toBe(SAFETY.trainingRestGapKcal);
    const weekly = e.trainingDay.kcal * 4 + e.restDay.kcal * 3;
    expect(Math.abs(weekly / 7 - e.average.kcal)).toBeLessThan(10);
    expect(e.average.proteinG).toBe(170);
    expect(e.warnings).toEqual([]);
    expect(e.method.length).toBeGreaterThan(3);
  });

  it('limits an unsafe pace and says so', () => {
    const e = estimateTargets({ ...base, pacePctPerWeek: 2 });
    expect(e.pacePctPerWeek).toBe(1);
    expect(e.warnings[0]).toMatch(/Pace limited to 1%/);
  });

  it('never goes below the calorie floor', () => {
    const e = estimateTargets({ ...base, sex: 'female', weightKg: 45, heightCm: 150, age: 60, activity: 'sedentary', pacePctPerWeek: 1 });
    expect(e.average.kcal).toBeGreaterThanOrEqual(SAFETY.kcalFloor);
    expect(e.restDay.kcal).toBeGreaterThanOrEqual(SAFETY.kcalFloor);
    expect(e.warnings.some((w) => w.includes('minimum'))).toBe(true);
  });

  it('keeps maintenance for maintain, recomp and performance', () => {
    for (const goal of ['maintain', 'recomp', 'performance'] as const) {
      const e = estimateTargets({ ...base, goals: [goal] });
      expect(e.average.kcal).toBe(Math.round(e.maintenance / 10) * 10);
    }
  });

  it('adds a surplus for gain', () => {
    const e = estimateTargets({ ...base, goals: ['gain'] });
    expect(e.average.kcal).toBeGreaterThan(e.maintenance);
  });

  it('keeps training and rest days close for any number of training days', () => {
    for (let t = 1; t <= 6; t++) {
      const e = estimateTargets({ ...base, trainingDaysPerWeek: t });
      expect(e.trainingDay.kcal - e.restDay.kcal).toBeLessThanOrEqual(SAFETY.trainingRestGapKcal + 10);
      expect(Math.abs((e.trainingDay.kcal * t + e.restDay.kcal * (7 - t)) / 7 - e.average.kcal)).toBeLessThanOrEqual(10);
    }
  });

  it('treats lose fat plus build muscle as recomposition at maintenance', () => {
    const e = estimateTargets({ ...base, goals: ['lose', 'gain'] });
    expect(e.average.kcal).toBe(Math.round(e.maintenance / 10) * 10);
    expect(e.average.proteinG).toBe(170);
    expect(e.warnings[0]).toMatch(/Losing fat and building muscle together/);
  });

  it('lets a lose or gain goal set direction when combined with others', () => {
    expect(combineGoals(['lose', 'performance']).energyGoal).toBe('lose');
    expect(combineGoals(['gain', 'recomp']).energyGoal).toBe('gain');
    expect(combineGoals(['performance']).energyGoal).toBe('performance');
    expect(combineGoals([]).energyGoal).toBe('maintain');
    expect(combineGoals(['gain', 'performance']).proteinPerKg).toBe(1.8);
  });

  it('uses one target when training every day', () => {
    const e = estimateTargets({ ...base, trainingDaysPerWeek: 7 });
    expect(e.trainingDay.kcal).toBe(e.restDay.kcal);
  });

  it('estimates water at about 35 ml per kg, in 250 ml steps', () => {
    expect(estimateTargets(base).waterMl).toBe(3000);
  });
});

describe('macrosFor', () => {
  it('sums close to the calorie target', () => {
    const m = macrosFor(2400, 80, 1.8);
    const kcal = m.proteinG * 4 + m.carbsG * 4 + m.fatG * 9;
    expect(Math.abs(kcal - 2400)).toBeLessThanOrEqual(10);
  });
  it('never returns negative carbs', () => {
    expect(macrosFor(1200, 150, 2.0).carbsG).toBeGreaterThanOrEqual(0);
  });
});
