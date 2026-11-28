import { dayType, perPortion, recipeToFood, type Recipe, foodFromLabel, macroMismatch, scaleNutrients, searchFoods, sumNutrients, totalsByMeal } from './nutrition';

const label = { kcal: 200, proteinG: 20, carbsG: 10, fatG: 8, fiberG: 2, sodiumMg: 300 };

describe('custom foods from a label', () => {
  it('stores per 100 g when the serving weight is known', () => {
    const f = foodFromLabel({ id: 'x', name: 'Bar', servingLabel: '1 bar', servingGrams: 50, perServing: label });
    expect(f.baseUnit).toBe('g');
    expect(f.nutrients.kcal).toBe(400);
    expect(f.servings[0]).toEqual({ label: '1 bar (50 g)', amount: 50 });
    // 1.5 bars
    expect(scaleNutrients(f, 50, 1.5)).toMatchObject({ kcal: 300, proteinG: 30, sodiumMg: 450 });
    // 30 g
    expect(scaleNutrients(f, 1, 30).kcal).toBe(120);
  });

  it('stores per serving when the weight is unknown, and keeps unknown nutrients unknown', () => {
    const f = foodFromLabel({ id: 'y', name: 'Shake', servingLabel: '', perServing: { kcal: 160, proteinG: 30, carbsG: 5, fatG: 2 } });
    expect(f.baseUnit).toBe('serving');
    expect(f.servings).toEqual([{ label: '1 serving', amount: 1 }]);
    const two = scaleNutrients(f, 1, 2);
    expect(two.kcal).toBe(320);
    expect(two.fiberG).toBeUndefined();
  });
});

describe('totals', () => {
  it('adds entries, treating unknown nutrients as zero', () => {
    const t = sumNutrients([label, { kcal: 100, proteinG: 1, carbsG: 20, fatG: 1 }]);
    expect(t).toMatchObject({ kcal: 300, proteinG: 21, fiberG: 2, sodiumMg: 300 });
    const byMeal = totalsByMeal([{ meal: 'lunch', nutrients: label }]);
    expect(byMeal.lunch.kcal).toBe(200);
    expect(byMeal.breakfast.kcal).toBe(0);
  });
});

describe('label sanity check', () => {
  it('flags only large gaps between calories and macros', () => {
    expect(macroMismatch(label)).toBeNull(); // 192 vs 200
    expect(macroMismatch({ kcal: 100, proteinG: 20, carbsG: 20, fatG: 10 })).toBe(250);
  });
});

describe('day type', () => {
  it('follows workouts unless overridden', () => {
    expect(dayType(undefined, true)).toBe('training');
    expect(dayType(undefined, false)).toBe('rest');
    expect(dayType('rest', true)).toBe('rest');
  });
});

describe('food search', () => {
  it('matches all words and prefers names starting with the query', () => {
    const list = [{ name: 'Greek yogurt, plain' }, { name: 'Yogurt, vanilla' }, { name: 'Banana' }];
    expect(searchFoods(list, 'yogurt').map((f) => f.name)).toEqual(['Yogurt, vanilla', 'Greek yogurt, plain']);
    expect(searchFoods(list, 'greek plain')).toHaveLength(1);
  });
});

describe('recipes', () => {
  const chicken = foodFromLabel({ id: 'c', name: 'Chicken breast', servingLabel: '100 g', servingGrams: 100, perServing: { kcal: 120, proteinG: 23, carbsG: 0, fatG: 2.6 } });
  const rice = foodFromLabel({ id: 'r', name: 'Rice, dry', servingLabel: '45 g', servingGrams: 45, perServing: { kcal: 160, proteinG: 3, carbsG: 36, fatG: 0 } });
  const ing = (f: typeof chicken, grams: number) => ({ foodId: f.id, foodName: f.name, quantity: grams, servingLabel: 'g', servingAmount: 1, nutrients: scaleNutrients(f, 1, grams) });
  const prep: Recipe = { id: '1', name: 'Chicken and rice', ingredients: [ing(chicken, 900), ing(rice, 450)], portions: 5, notes: '', updatedAt: 0 };

  it('splits the batch into portions', () => {
    // 900 g chicken = 1080 kcal, 450 g rice = 1600 kcal
    expect(perPortion(prep)).toMatchObject({ kcal: 536, proteinG: 47.4 });
    const food = recipeToFood(prep);
    expect(food).toMatchObject({ id: 'recipe-1', source: 'recipe', baseUnit: 'serving' });
    expect(scaleNutrients(food, 1, 2).kcal).toBe(1072);
  });

  it('logs weighed amounts when the cooked weight is known', () => {
    const food = recipeToFood({ ...prep, cookedWeightG: 2000 });
    expect(food.servings[0]).toEqual({ label: 'portion (400 g)', amount: 400 });
    expect(scaleNutrients(food, 400, 1).kcal).toBe(536);
    // 300 g of the cooked batch = 15% of 2680 kcal
    expect(scaleNutrients(food, 1, 300).kcal).toBe(402);
  });
});
