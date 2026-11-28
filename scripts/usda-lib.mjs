/**
 * Turns USDA FoodData Central "SR Legacy" CSV files into BBR's compact food list.
 * Source data: U.S. Department of Agriculture, Agricultural Research Service.
 * FoodData Central. Public domain (CC0 1.0). https://fdc.nal.usda.gov
 */

/** Minimal RFC 4180 CSV parser (quoted fields, doubled quotes, CRLF). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || r[0] !== '');
}

/** CSV text to objects keyed by header. */
export function records(text) {
  const [head, ...rows] = parseCsv(text);
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

/** FDC nutrient ids → BBR fields (per 100 g). */
export const NUTRIENTS = {
  1008: 'kcal',
  1003: 'proteinG',
  1005: 'carbsG',
  1004: 'fatG',
  1079: 'fiberG',
  2000: 'sugarG',
  1258: 'satFatG',
  1093: 'sodiumMg',
};
const ORDER = ['kcal', 'proteinG', 'carbsG', 'fatG', 'fiberG', 'sugarG', 'satFatG', 'sodiumMg'];

const r1 = (v) => Math.round(v * 10) / 10;

/**
 * Row format: [fdcId, name, kcal, protein, carbs, fat, fiber, sugar, satFat, sodium, portions]
 * Nutrients per 100 g; unknown values are null. portions: [[label, grams], ...].
 */
export function buildFoods({ food, foodNutrient, foodPortion, measureUnit = '' }) {
  const units = new Map(records(measureUnit).map((u) => [u.id, u.name]));
  const byFood = new Map();
  for (const f of records(food)) {
    byFood.set(f.fdc_id, { id: Number(f.fdc_id), name: f.description.trim(), n: {}, portions: [] });
  }
  for (const fn of records(foodNutrient)) {
    const key = NUTRIENTS[fn.nutrient_id];
    const f = byFood.get(fn.fdc_id);
    if (key && f && fn.amount !== '') f.n[key] = r1(Number(fn.amount));
  }
  for (const p of records(foodPortion)) {
    const f = byFood.get(p.fdc_id);
    const grams = Number(p.gram_weight);
    if (!f || !(grams > 0)) continue;
    const unit = units.get(p.measure_unit_id);
    const what = [unit && unit !== 'undetermined' ? unit : '', p.modifier, p.portion_description].map((s) => (s ?? '').trim()).filter(Boolean).join(' ');
    const amount = p.amount ? `${Number(p.amount)} ` : '';
    const label = `${amount}${what || 'portion'}`.trim();
    if (!f.portions.some(([l]) => l === label)) f.portions.push([label, r1(grams)]);
  }
  return [...byFood.values()]
    .filter((f) => f.name && f.n.kcal !== undefined && f.n.proteinG !== undefined && f.n.carbsG !== undefined && f.n.fatG !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((f) => [f.id, f.name, ...ORDER.map((k) => f.n[k] ?? null), f.portions.slice(0, 6)]);
}
