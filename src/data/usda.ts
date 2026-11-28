import type { Food, Nutrients } from '../domain/nutrition';

/** One compact row from public/data/usda-foods.json (values per 100 g; null = not measured). */
export type UsdaRow = [number, string, number, number, number, number, number | null, number | null, number | null, number | null, [string, number][]];

export function usdaRowToFood(r: UsdaRow): Food {
  const [id, name, kcal, proteinG, carbsG, fatG, fiberG, sugarG, satFatG, sodiumMg, portions] = r;
  const n: Nutrients = { kcal, proteinG, carbsG, fatG };
  if (fiberG !== null) n.fiberG = fiberG;
  if (sugarG !== null) n.sugarG = sugarG;
  if (satFatG !== null) n.satFatG = satFatG;
  if (sodiumMg !== null) n.sodiumMg = sodiumMg;
  return {
    id: `usda-${id}`,
    name,
    source: 'usda',
    baseUnit: 'g',
    baseAmount: 100,
    nutrients: n,
    servings: [...portions.map(([label, grams]) => ({ label: `${label} (${grams} g)`, amount: grams })), { label: 'g', amount: 1 }],
    updatedAt: 0,
  };
}

let cache: Promise<UsdaRow[] | null> | null = null;

/** Loads the built-in USDA list once. Resolves null when it is not available (e.g. not built yet). */
export function loadUsda(): Promise<UsdaRow[] | null> {
  cache ??= fetch(`${import.meta.env.BASE_URL}data/usda-foods.json`)
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { foods?: UsdaRow[] } | null) => j?.foods ?? null)
    .catch(() => null);
  return cache;
}

/** Search the USDA list: every word must match; names starting with the first word rank first, then shorter names. */
export function searchUsda(rows: UsdaRow[], query: string, limit = 40): Food[] {
  const words = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (!words.length) return [];
  const hits: { r: UsdaRow; score: number }[] = [];
  for (const r of rows) {
    const name = r[1].toLowerCase();
    if (!words.every((w) => name.includes(w))) continue;
    const score = (name.startsWith(words[0]!) ? 0 : 1000) + (name.includes('raw') ? 0 : 50) + name.length;
    hits.push({ r, score });
  }
  return hits.sort((a, b) => a.score - b.score).slice(0, limit).map((h) => usdaRowToFood(h.r));
}
