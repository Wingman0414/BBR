import { batchFraction, groceryAmountText, groceryFromPlan, groceryText, planNutrients, weekOf, weekStart, type PlanItemLike } from './kitchen';
import { foodFromLabel, recipeToFood, type Food, type Recipe } from './nutrition';

const chicken = foodFromLabel({ id: 'chicken', name: 'Chicken breast', servingLabel: '100 g', servingGrams: 100, perServing: { kcal: 120, proteinG: 23, carbsG: 0, fatG: 2.6 } });
const rice = foodFromLabel({ id: 'rice', name: 'Jasmine rice, dry', servingLabel: '45 g', servingGrams: 45, perServing: { kcal: 160, proteinG: 3, carbsG: 36, fatG: 0 } });
const bar = foodFromLabel({ id: 'bar', name: 'Protein bar', servingLabel: '1 bar', perServing: { kcal: 200, proteinG: 20, carbsG: 22, fatG: 7 } });

const ing = (f: Food, grams: number) => ({ foodId: f.id, foodName: f.name, quantity: grams, servingLabel: 'g', servingAmount: 1, nutrients: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 } });
const prep: Recipe = { id: 'r1', name: 'Chicken and rice', ingredients: [ing(chicken, 900), ing(rice, 450)], portions: 5, cookedWeightG: 2000, notes: '', updatedAt: 0 };
const prepFood = recipeToFood(prep);

const planned = (f: Food, servingIndex: number, quantity: number): PlanItemLike => {
  const s = f.servings[servingIndex]!;
  return { foodId: f.id, foodName: f.name, source: f.source, quantity, servingLabel: s.label, servingAmount: s.amount, baseUnit: f.baseUnit, nutrients: { kcal: 1, proteinG: 0, carbsG: 0, fatG: 0 } };
};

const maps = (recipes: Recipe[], foods: Food[]) => [new Map(recipes.map((r) => [r.id, r])), new Map(foods.map((f) => [f.id, f]))] as const;

describe('weeks', () => {
  it('starts on Monday', () => {
    expect(weekStart('2026-11-28')).toBe('2026-11-23'); // Saturday
    expect(weekStart('2026-11-23')).toBe('2026-11-23');
    expect(weekStart('2026-11-29')).toBe('2026-11-23'); // Sunday
    expect(weekOf('2026-12-31')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  });
});

describe('planned numbers', () => {
  it('follow the current food, or fall back to what was planned', () => {
    const item = planned(chicken, 0, 2); // 2 × 100 g
    expect(planNutrients(item, chicken).kcal).toBe(240);
    expect(planNutrients(item, undefined).kcal).toBe(1);
    expect(planNutrients(item, { ...chicken, baseUnit: 'serving' }).kcal).toBe(1);
  });
});

describe('grocery list', () => {
  it('splits a planned recipe into its ingredients and rounds up to whole batches', () => {
    // Five 400 g portions in the batch; 6 portions planned across the week.
    const items = Array.from({ length: 6 }, () => planned(prepFood, 0, 1));
    const [recipes, foods] = maps([prep], [chicken, rice, prepFood]);
    expect(batchFraction(items[0]!, prep)).toBeCloseTo(0.2);

    const whole = groceryFromPlan(items, recipes, foods, { wholeBatches: true });
    expect(whole.batches).toEqual([{ recipeId: 'r1', name: 'Chicken and rice', portionsPlanned: 6, batches: 2 }]);
    expect(whole.lines.map((l) => [l.name, Math.round(l.amount)])).toEqual([['Chicken breast', 1800], ['Jasmine rice, dry', 900]]);

    const exact = groceryFromPlan(items, recipes, foods, { wholeBatches: false });
    expect(exact.lines.map((l) => Math.round(l.amount))).toEqual([1080, 540]);
  });

  it('works out recipes logged by cooked weight or by portion', () => {
    const [recipes, foods] = maps([prep], [chicken, rice, prepFood]);
    const byGrams = groceryFromPlan([planned(prepFood, 1, 1000)], recipes, foods, { wholeBatches: false }); // 1000 g cooked = half
    expect(byGrams.lines.map((l) => l.amount)).toEqual([450, 225]);

    const noWeight: Recipe = { ...prep, id: 'r2', cookedWeightG: undefined, portions: 4 };
    const noWeightFood = recipeToFood(noWeight);
    const [r2, f2] = maps([noWeight], [chicken, rice, noWeightFood]);
    const byPortion = groceryFromPlan([planned(noWeightFood, 0, 2)], r2, f2, { wholeBatches: false });
    expect(byPortion.lines.map((l) => l.amount)).toEqual([450, 225]);
  });

  it('adds plain foods and merges the same food across days and recipes', () => {
    const [recipes, foods] = maps([prep], [chicken, rice, prepFood, bar]);
    const items = [planned(bar, 0, 1), planned(bar, 0, 2), planned(chicken, 1, 200), planned(prepFood, 0, 5)];
    const result = groceryFromPlan(items, recipes, foods, { wholeBatches: true });
    const chickenLine = result.lines.find((l) => l.name === 'Chicken breast')!;
    expect(chickenLine.amount).toBe(1100);
    expect(chickenLine.usedFor).toEqual(['Chicken breast', 'Chicken and rice']);
    const barLine = result.lines.find((l) => l.name === 'Protein bar')!;
    expect(groceryAmountText(barLine)).toBe('3 × 1 bar');
  });

  it('reports a recipe it cannot measure instead of guessing', () => {
    const changed: Recipe = { ...prep, cookedWeightG: undefined };
    const [recipes, foods] = maps([changed], [chicken, rice]);
    const result = groceryFromPlan([planned(prepFood, 1, 400)], recipes, foods); // planned by grams, recipe no longer has a weight
    expect(result.lines).toEqual([]);
    expect(result.unresolved).toEqual(['Chicken and rice']);
    expect(groceryFromPlan([planned(prepFood, 0, 1)], new Map(), foods).unresolved).toEqual(['Chicken and rice']);
  });

  it('shows amounts in metric with an imperial guide, and copies unticked lines', () => {
    expect(groceryAmountText({ amount: 1800, unit: 'g' })).toBe('1.8 kg');
    expect(groceryAmountText({ amount: 1000, unit: 'g' }, true)).toBe('1 kg (about 2.2 lb)');
    expect(groceryAmountText({ amount: 200, unit: 'g' }, true)).toBe('200 g (about 7.1 oz)');
    expect(groceryAmountText({ amount: 500, unit: 'ml' }, true)).toBe('500 ml (about 16.9 fl oz)');
    expect(groceryText('Groceries', [{ name: 'Rice', amount: '900 g', checked: false }, { name: 'Eggs', amount: '', checked: true }, { name: 'Foil', amount: '', checked: false }])).toBe('Groceries\n- Rice: 900 g\n- Foil');
  });
});
