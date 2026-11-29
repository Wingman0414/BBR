import { isBarcode, lookupBarcode, offToFood } from './off';
import { deleteAllData } from './repo';
import { saveFood } from './fuel';
import { foodFromLabel, scaleNutrients } from '../domain/nutrition';

const product = {
  product_name: 'Greek yogurt plain',
  brands: 'Hilltop, Store',
  serving_size: '170 g',
  serving_quantity: 170,
  nutriments: { 'energy-kcal_100g': 59, proteins_100g: 10.3, carbohydrates_100g: 3.6, fat_100g: 0.4, sodium_100g: 0.036 },
};
const ok = (body: unknown) => (async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch;

beforeEach(async () => {
  await deleteAllData();
});

describe('barcodes', () => {
  it('validates codes', () => {
    expect(isBarcode('0123456789012')).toBe(true);
    expect(isBarcode('12ab')).toBe(false);
  });

  it('converts an Open Food Facts product per 100 g with its serving', () => {
    const f = offToFood('0123456789012', product)!;
    expect(f).toMatchObject({ id: 'off-0123456789012', source: 'off', brand: 'Hilltop', nutrients: { kcal: 59, sodiumMg: 36 } });
    expect(f.servings[0]).toEqual({ label: '170 g', amount: 170 });
    expect(scaleNutrients(f, 170, 1).proteinG).toBe(17.5);
    expect(offToFood('1', { product_name: 'No data', nutriments: {} })).toBeNull();
  });

  it('converts vitamins and minerals from grams, leaving vitamin A and folate out', () => {
    const f = offToFood('1', { product_name: 'Milk', nutriments: { 'energy-kcal_100g': 42, proteins_100g: 3.4, carbohydrates_100g: 5, fat_100g: 1, calcium_100g: 0.125, 'vitamin-d_100g': 0.0000012, 'vitamin-a_100g': 0.00005, iron_100g: '' } })!;
    expect(f.nutrients.calciumMg).toBe(125);
    expect(f.nutrients.vitDMcg).toBe(1.2);
    expect(f.nutrients.vitAMcg).toBeUndefined();
    expect(f.nutrients.ironMg).toBeUndefined();
  });

  it('prefers your own food with that barcode, and reports missing products', async () => {
    await saveFood({ ...foodFromLabel({ id: 'custom-y', name: 'My yogurt', servingLabel: 'cup', perServing: { kcal: 100, proteinG: 17, carbsG: 6, fatG: 0 } }), barcode: '0123456789012' });
    const mine = await lookupBarcode('0123456789012', ok({ status: 1, product }));
    expect(mine.status === 'found' && mine.food.name).toBe('My yogurt');
    const off = await lookupBarcode('99999999', ok({ status: 1, product }));
    expect(off.status === 'found' && off.food.source).toBe('off');
    expect((await lookupBarcode('88888888', ok({ status: 0 }))).status).toBe('not-found');
    expect((await lookupBarcode('77777777', ok({ status: 1, product: { product_name: 'x' } }))).status).toBe('incomplete');
  });
});
