import { searchUsda, usdaRowToFood, type UsdaRow } from '../data/usda';
import { foodFromLabel } from './nutrition';
import { foodName, matchFood, parseRecipe, readIngredient, readQuantity, resolveAmount, toIngredient } from './recipeImport';

const r = (id: number, name: string, kcal: number, portions: [string, number][]): UsdaRow => [id, name, kcal, 1, 1, 1, null, null, null, null, portions];
const rows: UsdaRow[] = [
  r(1, 'Chicken, broilers or fryers, breast, meat and skin, raw', 172, [['0.5 breast, bone removed', 145]]),
  r(2, 'Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw', 120, [['1 breast', 174]]),
  r(3, 'Rice, white, long-grain, regular, raw, enriched', 365, [['1 cup', 185]]),
  r(4, 'Oil, olive, salad or cooking', 884, [['1 tablespoon', 13.5], ['1 cup', 216], ['1 tsp', 4.5]]),
  r(5, 'Garlic, raw', 149, [['1 cup', 136], ['1 tsp', 2.8], ['1 clove', 3], ['3 cloves', 9]]),
  r(6, 'Onions, raw', 40, [['1 cup, chopped', 160], ['1 large', 150], ['1 medium (2-1/2" dia)', 110]]),
  r(7, 'Egg, whole, raw, fresh', 143, [['1 large', 50], ['1 extra large', 56], ['1 medium', 44]]),
  r(8, 'Beans, black, mature seeds, raw', 341, [['1 cup', 194]]),
  r(9, 'Beans, black, mature seeds, canned, low sodium', 91, [['1 cup', 240]]),
  r(10, 'Yogurt, Greek, strawberry, lowfat', 105, []),
  r(11, 'Yogurt, Greek, plain, nonfat', 59, [['1 container (6 oz)', 170]]),
  r(12, 'Cheese, cheddar', 403, [['1 cup, diced', 132], ['1 cup, shredded', 113]]),
  r(13, 'Spices, cumin seed', 375, [['1 tsp, whole', 2.1]]),
  r(14, 'Broccoli, raw', 34, [['1 cup chopped', 91]]),
];
const search = (q: string) => searchUsda(rows, q);
const food = (id: number) => usdaRowToFood(rows.find((x) => x[0] === id)!);

describe('reading amounts', () => {
  it('reads whole numbers, decimals, fractions and ranges', () => {
    expect(readQuantity('2 cups')).toMatchObject({ quantity: 2 });
    expect(readQuantity('1 1/2 lb')).toMatchObject({ quantity: 1.5 });
    expect(readQuantity('1/4 cup')).toMatchObject({ quantity: 0.25 });
    expect(readQuantity('½ tsp')).toMatchObject({ quantity: 0.5 });
    expect(readQuantity('1½ cups')).toMatchObject({ quantity: 1.5 });
    expect(readQuantity('2.5 kg')).toMatchObject({ quantity: 2.5 });
    expect(readQuantity('2-3 cloves')).toMatchObject({ quantity: 2, rest: ' cloves' });
    expect(readQuantity('Salt to taste')).toBeNull();
  });

  it('reads units, pack sizes and a weight in brackets', () => {
    expect(readIngredient('- 1 1/2 lb boneless skinless chicken breasts, cubed')).toMatchObject({ name: 'chicken breasts', quantity: 680.4, unit: 'g', unitKind: 'mass', hint: 'meat only' });
    expect(readIngredient('1 cup (185 g) long-grain white rice, uncooked')).toMatchObject({ name: 'long-grain white rice', quantity: 185, unit: 'g' });
    expect(readIngredient('1 (15 oz) can black beans, drained and rinsed')).toMatchObject({ name: 'black beans', quantity: 425.25, unit: 'g', hint: 'canned' });
    expect(readIngredient('2 Tbsp extra-virgin olive oil')).toMatchObject({ name: 'olive oil', unit: 'tbsp', unitKind: 'volume' });
    expect(readIngredient('1 T butter')).toMatchObject({ unit: 'tbsp' });
    expect(readIngredient('1 t vanilla')).toMatchObject({ unit: 'tsp' });
    expect(readIngredient('3 cloves garlic, minced')).toMatchObject({ name: 'garlic', quantity: 3, unit: 'clove', unitKind: 'count' });
    expect(readIngredient('1 large onion, diced')).toMatchObject({ name: 'onion', quantity: 1, unitKind: 'count', size: 'large' });
    expect(readIngredient('200g Greek yogurt')).toMatchObject({ name: 'Greek yogurt', quantity: 200, unit: 'g' });
    expect(readIngredient('500 ml milk')).toMatchObject({ name: 'milk', quantity: 500, unit: 'ml', unitKind: 'volume' });
  });

  it('reads amount-last lines and table rows', () => {
    expect(readIngredient('Chicken breast: 500 g')).toMatchObject({ name: 'Chicken breast', quantity: 500, unit: 'g' });
    expect(readIngredient('Olive oil – 1 tbsp')).toMatchObject({ name: 'Olive oil', unit: 'tbsp' });
    expect(readIngredient('| Jasmine rice | 300 g |')).toMatchObject({ name: 'Jasmine rice', quantity: 300 });
    expect(readIngredient('Rice\t2 cups')).toMatchObject({ name: 'Rice', unit: 'cup' });
    expect(readIngredient('|---|---|')).toBeNull();
    expect(readIngredient('Preheat the oven.')).toBeNull();
  });

  it('keeps only the food in the name', () => {
    expect(foodName('fresh spinach, roughly chopped (optional)')).toBe('spinach');
    expect(foodName('cheddar cheese - grated')).toBe('cheddar cheese');
  });
});

describe('reading a whole recipe', () => {
  const text = `**Chicken Burrito Bowls**

Prep 10 min · Serves 4

## Ingredients
- 1 lb chicken breast
- 1 cup white rice
- Salt and pepper, to taste

## Instructions
1. Cook the rice.
2. Brown the chicken.

Notes
Keeps 4 days.`;

  it('picks up the name, portions, ingredients and steps', () => {
    const p = parseRecipe(text);
    expect(p.title).toBe('Chicken Burrito Bowls');
    expect(p.portions).toBe(4);
    expect(p.ingredients.map((i) => i.name)).toEqual(['chicken breast', 'white rice', 'Salt and pepper']);
    expect(p.ingredients[2]!.quantity).toBeUndefined();
    expect(p.steps).toBe('1. Cook the rice.\n2. Brown the chicken.');
  });

  it('reads a plain list with no headings', () => {
    const p = parseRecipe('Overnight oats\n80 g oats\n200 ml milk\n1 tbsp honey');
    expect(p.title).toBe('Overnight oats');
    expect(p.ingredients).toHaveLength(3);
    expect(p.steps).toBeUndefined();
  });
});

describe('matching foods and amounts', () => {
  it('matches every word when it can, and fewer words as a guess', () => {
    expect(matchFood('chicken breasts', search, 5, 'meat only')).toMatchObject({ confidence: 'sure', foods: [{ name: 'Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw' }] });
    expect(matchFood('black beans', search, 5, 'canned').foods[0]!.name).toContain('canned');
    expect(matchFood('broccoli florets', search)).toMatchObject({ confidence: 'guess', foods: [{ name: 'Broccoli, raw' }] });
    expect(matchFood('dragonfruit', search)).toEqual({ foods: [], confidence: 'none' });
  });

  it('puts the plain food before flavoured ones', () => {
    expect(matchFood('Greek yogurt', search).foods[0]!.name).toBe('Yogurt, Greek, plain, nonfat');
  });

  it('turns weights, cups, spoons and counts into the food\'s portions', () => {
    const amount = (line: string, id: number) => {
      const f = food(id);
      const a = resolveAmount(readIngredient(line)!, f);
      return a && { label: f.servings[a.servingIndex]!.label, qty: a.quantity };
    };
    expect(amount('500 g chicken breast', 2)).toEqual({ label: 'g', qty: 500 });
    expect(amount('2 cups rice', 3)).toEqual({ label: '1 cup (185 g)', qty: 2 });
    expect(amount('1/2 cup rice', 3)).toEqual({ label: '1 cup (185 g)', qty: 0.5 });
    // No tablespoon portion for rice: worked out from the cup.
    expect(amount('2 tbsp rice', 3)).toEqual({ label: 'g', qty: 23 });
    expect(amount('2 tbsp olive oil', 4)).toEqual({ label: '1 tablespoon (13.5 g)', qty: 2 });
    expect(amount('3 cloves garlic', 5)).toEqual({ label: '1 clove (3 g)', qty: 3 });
    expect(amount('1 medium onion', 6)).toEqual({ label: '1 medium (2-1/2" dia) (110 g)', qty: 1 });
    expect(amount('3 eggs', 7)).toEqual({ label: '1 large (50 g)', qty: 3 });
    expect(amount('2 chicken breasts', 1)).toEqual({ label: 'g', qty: 580 });
    expect(amount('1/4 cup shredded cheddar', 12)).toEqual({ label: '1 cup, shredded (113 g)', qty: 0.25 });
    // Cups of a food with no cup portion cannot be worked out.
    expect(amount('1 cup Greek yogurt', 10)).toBeNull();
  });

  it('works with your own foods', () => {
    const shake = foodFromLabel({ id: 'whey', name: 'Whey protein', servingLabel: '1 scoop', servingGrams: 30, perServing: { kcal: 120, proteinG: 24, carbsG: 3, fatG: 1.5 } });
    const a = resolveAmount(readIngredient('2 scoops whey protein')!, shake);
    expect(a && toIngredient(shake, a)).toMatchObject({ foodId: 'whey', quantity: 2, servingLabel: '1 scoop (30 g)', nutrients: { kcal: 240, proteinG: 48 } });
    const bar = foodFromLabel({ id: 'bar', name: 'Protein bar', servingLabel: '1 bar', perServing: { kcal: 200, proteinG: 20, carbsG: 22, fatG: 7 } });
    expect(resolveAmount(readIngredient('2 protein bars')!, bar)).toEqual({ servingIndex: 0, quantity: 2 });
    expect(resolveAmount(readIngredient('100 g protein bar')!, bar)).toBeNull();
  });
});
