import { searchUsda, usdaRowToFood, type UsdaRow } from './usda';
import { scaleNutrients } from '../domain/nutrition';

const rows: UsdaRow[] = [
  [1, 'Bananas, raw', 89, 1.1, 22.8, 0.3, 2.6, 12.2, 0.1, 1, [['1 medium (7" to 7-7/8" long)', 118]]],
  [2, 'Bread, banana, prepared from recipe', 326, 4.3, 54.6, 10.5, 1.1, null, null, 302, []],
  [3, 'Chicken, broilers or fryers, breast, meat only, raw', 120, 22.5, 0, 2.6, 0, 0, 0.6, 45, []],
];

describe('USDA foods', () => {
  it('turns rows into foods per 100 g with portions and grams', () => {
    const f = usdaRowToFood(rows[0]!);
    expect(f).toMatchObject({ id: 'usda-1', source: 'usda', baseUnit: 'g', baseAmount: 100 });
    expect(f.servings.map((s) => s.label)).toEqual(['1 medium (7" to 7-7/8" long) (118 g)', 'g']);
    expect(scaleNutrients(f, 118, 1).kcal).toBe(105);
    expect(usdaRowToFood(rows[1]!).nutrients.sugarG).toBeUndefined();
  });

  it('ranks names that start with the query first', () => {
    expect(searchUsda(rows, 'banana').map((f) => f.name)).toEqual(['Bananas, raw', 'Bread, banana, prepared from recipe']);
    expect(searchUsda(rows, 'chicken breast raw')).toHaveLength(1);
    expect(searchUsda(rows, '')).toEqual([]);
  });
});
