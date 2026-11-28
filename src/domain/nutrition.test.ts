import { dayType, foodFromLabel, macroMismatch, scaleNutrients, searchFoods, sumNutrients, totalsByMeal } from './nutrition';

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
