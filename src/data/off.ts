import { db } from './db';
import type { Food, MicroKey, Nutrients } from '../domain/nutrition';

/**
 * Barcode lookup on Open Food Facts (https://world.openfoodfacts.org).
 * Data © Open Food Facts contributors, Open Database License (ODbL); shown with attribution.
 * Limits: about 15 product reads per minute per user, so lookups only happen on a scan or typed code.
 */

export const isBarcode = (code: string) => /^\d{8,14}$/.test(code.trim());

interface OffProduct {
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
}

const OFF_MICROS: [MicroKey, string, number][] = [
  ['potassiumMg', 'potassium_100g', 1000],
  ['calciumMg', 'calcium_100g', 1000],
  ['ironMg', 'iron_100g', 1000],
  ['magnesiumMg', 'magnesium_100g', 1000],
  ['zincMg', 'zinc_100g', 1000],
  ['vitCMg', 'vitamin-c_100g', 1000],
  ['vitDMcg', 'vitamin-d_100g', 1e6],
  ['vitEMg', 'vitamin-e_100g', 1000],
  ['vitKMcg', 'vitamin-k_100g', 1e6],
  ['b12Mcg', 'vitamin-b12_100g', 1e6],
];

const num = (v: unknown) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? undefined : Math.round(Number(v) * 10) / 10);

/** Converts an Open Food Facts product to a BBR food per 100 g. Null when the core values are missing. */
export function offToFood(code: string, p: OffProduct): Food | null {
  const n = p.nutriments ?? {};
  const kcal = num(n['energy-kcal_100g']) ?? (num(n['energy_100g']) !== undefined ? Math.round(num(n['energy_100g'])! / 4.184) : undefined);
  const proteinG = num(n['proteins_100g']);
  const carbsG = num(n['carbohydrates_100g']);
  const fatG = num(n['fat_100g']);
  const name = (p.product_name || p.product_name_en || '').trim();
  if (!name || kcal === undefined || proteinG === undefined || carbsG === undefined || fatG === undefined) return null;
  const nutrients: Nutrients = { kcal, proteinG, carbsG, fatG };
  const fiber = num(n['fiber_100g']);
  const sugar = num(n['sugars_100g']);
  const sat = num(n['saturated-fat_100g']);
  // Sodium is reported in grams; convert before rounding so small amounts are kept.
  const sodiumRaw = n['sodium_100g'];
  const sodiumMg = sodiumRaw === undefined || sodiumRaw === '' || Number.isNaN(Number(sodiumRaw)) ? undefined : Math.round(Number(sodiumRaw) * 1000);
  if (fiber !== undefined) nutrients.fiberG = fiber;
  if (sugar !== undefined) nutrients.sugarG = sugar;
  if (sat !== undefined) nutrients.satFatG = sat;
  if (sodiumMg !== undefined) nutrients.sodiumMg = sodiumMg;
  // Open Food Facts reports vitamins and minerals in grams per 100 g. Vitamin A and folate are left out
  // because the unit basis (IU or RAE, folic acid or DFE) is not reliable.
  for (const [key, field, scale] of OFF_MICROS) {
    const raw = n[field];
    if (raw === undefined || raw === '' || Number.isNaN(Number(raw))) continue;
    const v = Math.round(Number(raw) * scale * 100) / 100;
    if (v >= 0) nutrients[key] = v;
  }
  const servingG = num(p.serving_quantity);
  const servings = [];
  if (servingG && servingG > 0) servings.push({ label: `${p.serving_size?.trim() || 'serving'}${/\bg\b/.test(p.serving_size ?? '') ? '' : ` (${servingG} g)`}`, amount: servingG });
  servings.push({ label: 'g', amount: 1 });
  return {
    id: `off-${code}`,
    name,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    barcode: code,
    source: 'off',
    baseUnit: 'g',
    baseAmount: 100,
    nutrients,
    servings,
    updatedAt: Date.now(),
  };
}

export type LookupResult = { status: 'found'; food: Food } | { status: 'incomplete' | 'not-found' | 'offline' | 'error' };

/** Your own foods with this barcode win; then Open Food Facts. */
export async function lookupBarcode(code: string, fetcher: typeof fetch = fetch): Promise<LookupResult> {
  const clean = code.trim();
  const mine = await db.foods.where('barcode').equals(clean).first();
  if (mine) return { status: 'found', food: mine };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { status: 'offline' };
  try {
    const res = await fetcher(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`);
    if (res.status === 404) return { status: 'not-found' };
    if (!res.ok) return { status: 'error' };
    const j = (await res.json()) as { status?: number; product?: OffProduct };
    if (j.status !== 1 || !j.product) return { status: 'not-found' };
    const food = offToFood(clean, j.product);
    return food ? { status: 'found', food } : { status: 'incomplete' };
  } catch {
    return { status: 'error' };
  }
}
