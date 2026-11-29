import { WATER_DEFAULT_ML, waterGoal, waterGoalProblem } from './water';

describe('water goal', () => {
  it("uses the user's goal, then the setup estimate, then 2.5 L", () => {
    expect(waterGoal({ waterGoalMl: 3785, targets: { waterMl: 3000 } })).toBe(3785);
    expect(waterGoal({ waterGoalMl: null, targets: { waterMl: 3000 } })).toBe(3000);
    expect(waterGoal({ targets: null })).toBe(WATER_DEFAULT_ML);
    expect(waterGoal(undefined)).toBe(WATER_DEFAULT_ML);
  });
  it('keeps goals between 1 and 6 litres', () => {
    expect(waterGoalProblem(3785)).toBeNull();
    expect(waterGoalProblem(500)).toMatch(/at least/);
    expect(waterGoalProblem(8000)).toMatch(/6 litres/);
    expect(waterGoalProblem(Number.NaN)).toMatch(/at least/);
  });
});
