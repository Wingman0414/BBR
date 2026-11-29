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

  it('reads vitamins and minerals after the portions, when the list has them', () => {
    const f = usdaRowToFood([1, 'Bananas, raw', 89, 1.1, 22.8, 0.3, 2.6, 12.2, 0.1, 1, [], 358, 5, 0.3, 27, 0.2, 3, 8.7, 0, 0.1, 0.5, 0, 20]);
    expect(f.nutrients).toMatchObject({ potassiumMg: 358, calciumMg: 5, vitCMg: 8.7, vitDMcg: 0, folateMcg: 20 });
    expect(usdaRowToFood(rows[0]!).nutrients.potassiumMg).toBeUndefined();
  });

  it('ranks names that start with the query first', () => {
    expect(searchUsda(rows, 'banana').map((f) => f.name)).toEqual(['Bananas, raw', 'Bread, banana, prepared from recipe']);
    expect(searchUsda(rows, 'chicken breast raw')).toHaveLength(1);
    expect(searchUsda(rows, '')).toEqual([]);
  });

  it('puts the everyday food first: whole egg before parts, fresh before processed or branded', () => {
    const r = (id: number, name: string): UsdaRow => [id, name, 100, 1, 1, 1, null, null, null, null, []];
    const eggs = [r(10, 'Eggplant, raw'), r(11, 'Egg, yolk, raw, fresh'), r(12, 'Egg, white, raw, fresh'), r(13, 'Egg, whole, raw, fresh'), r(14, 'Eggs, scrambled, frozen mixture'), r(15, 'Babyfood, cereal, with eggs, strained')];
    expect(searchUsda(eggs, 'egg')[0]!.name).toBe('Egg, whole, raw, fresh');
    expect(searchUsda(eggs, 'eggs')[0]!.name).toBe('Egg, whole, raw, fresh');
    expect(searchUsda(eggs, 'egg white')[0]!.name).toBe('Egg, white, raw, fresh');
    expect(searchUsda(eggs, 'egg').at(-1)!.name).toBe('Babyfood, cereal, with eggs, strained');

    const fish = [r(20, 'Salmon nuggets, breaded, frozen, heated'), r(21, 'Fish, salmon, pink, raw')];
    expect(searchUsda(fish, 'salmon')[0]!.name).toBe('Fish, salmon, pink, raw');
    const oats = [r(30, 'Oil, oat'), r(31, "Oats (Includes foods for USDA's Food Distribution Program)"), r(32, 'Cereals, QUAKER, Quick Oats, Dry')];
    expect(searchUsda(oats, 'oats').map((f) => f.id)).toEqual(['usda-31', 'usda-30', 'usda-32']);
  });
});
