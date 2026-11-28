import { findFits, MIN_KCAL_LEFT, remainingFrom } from './mealFinder';
import type { Food } from './nutrition';

const food = (id: string, kcal: number, proteinG: number, carbsG: number, fatG: number, label = '1 serving'): Food => ({
  id, name: id, source: 'custom', baseUnit: 'serving', baseAmount: 1, updatedAt: 0,
  nutrients: { kcal, proteinG, carbsG, fatG }, servings: [{ label, amount: 1 }],
});

describe('remainingFrom', () => {
  it('subtracts and rounds', () => {
    expect(remainingFrom({ kcal: 2400, proteinG: 170, carbsG: 265, fatG: 75 }, { kcal: 1800.4, proteinG: 120.6, carbsG: 200, fatG: 60 }))
      .toEqual({ kcal: 600, proteinG: 49, carbsG: 65, fatG: 15 });
  });
});

describe('findFits', () => {
  const left = { kcal: 500, proteinG: 45, carbsG: 50, fatG: 15 };

  it('never suggests more than the calories left', () => {
    const fits = findFits([food('pizza', 300, 12, 35, 12), food('shake', 160, 30, 6, 2)], left);
    for (const f of fits) expect(f.nutrients.kcal).toBeLessThanOrEqual(left.kcal * 1.03);
    expect(fits.find((f) => f.food.id === 'pizza')?.quantity).toBe(1.5); // 450 kcal, not 600
  });

  it('prefers protein when protein is still needed', () => {
    const fits = findFits([food('cookies', 250, 2, 35, 12), food('chicken bowl', 450, 42, 40, 10)], left);
    expect(fits[0]!.food.id).toBe('chicken bowl');
  });

  it('penalises big fat overshoots', () => {
    const fits = findFits([food('nuts', 240, 8, 8, 21), food('yogurt', 240, 22, 30, 3)], { ...left, proteinG: 5 });
    expect(fits[0]!.food.id).toBe('yogurt');
  });

  it('suggests weight-only foods in 100 g steps', () => {
    const rice: Food = { id: 'rice', name: 'rice', source: 'usda', baseUnit: 'g', baseAmount: 100, updatedAt: 0, nutrients: { kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 }, servings: [{ label: 'g', amount: 1 }] };
    const [fit] = findFits([rice], left);
    expect(fit!.quantity % 50).toBe(0);
    expect(fit!.nutrients.kcal).toBeLessThanOrEqual(515);
  });

  it('suggests nothing when almost no calories are left', () => {
    expect(findFits([food('apple', 80, 0, 20, 0)], { ...left, kcal: MIN_KCAL_LEFT - 1 })).toEqual([]);
  });

  it('skips foods too big for any amount', () => {
    expect(findFits([food('feast', 2000, 80, 200, 90)], left)).toEqual([]);
  });
});
