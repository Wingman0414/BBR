import { MICROS, type Food, type Nutrients } from '../domain/nutrition';

/**
 * One compact row from public/data/usda-foods.json (values per 100 g; null = not measured).
 * Vitamins and minerals follow the portions, in MICROS order; older lists stop at the portions.
 */
export type UsdaRow = [number, string, number, number, number, number, number | null, number | null, number | null, number | null, [string, number][], ...(number | null)[]];

export function usdaRowToFood(r: UsdaRow): Food {
  const [id, name, kcal, proteinG, carbsG, fatG, fiberG, sugarG, satFatG, sodiumMg, portions] = r;
  const n: Nutrients = { kcal, proteinG, carbsG, fatG };
  if (fiberG !== null) n.fiberG = fiberG;
  if (sugarG !== null) n.sugarG = sugarG;
  if (satFatG !== null) n.satFatG = satFatG;
  if (sodiumMg !== null) n.sodiumMg = sodiumMg;
  MICROS.forEach((k, i) => {
    const v = r[11 + i];
    if (typeof v === 'number') n[k] = v;
  });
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

/** "eggs" → "egg", "potatoes" → "potato", so plurals still match USDA's names. */
const stem = (w: string) => (w.length > 4 && w.endsWith('es') && /(oes|ches|shes|sses)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/** Entries most people do not mean unless they ask for them. */
const NICHE = /babyfood|alaska native|navajo|hopi|apache|industrial|imitation|human|infant formula|fast foods|restaurant|school lunch|usda commodity/;
/** Processed forms rank below the fresh food unless asked for. */
const PROCESSED = /\b(dry|dried|powder|canned|frozen|mix|dehydrated|flour|breaded|nuggets|oil)\b/;

/**
 * Search the USDA list: every word must match. The plain, everyday food ranks first:
 * names whose first part is the food you typed ("Egg, ..." for egg or eggs), whole foods
 * over parts (whole egg before egg white, unless you type "white"), raw before prepared,
 * fresh before dried or canned, and branded, baby or specialist entries last.
 * Shorter names break ties.
 */
export function searchUsda(rows: UsdaRow[], query: string, limit = 40): Food[] {
  const typed = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const words = typed.map(stem);
  if (!words.length) return [];
  const first = words[0]!;
  const startsWord = new RegExp(`^${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(e?s)?\\b`);
  const asked = (re: RegExp) => typed.some((w) => re.test(w));
  const hits: { r: UsdaRow; score: number }[] = [];
  for (const r of rows) {
    const name = r[1].toLowerCase();
    if (!words.every((w) => name.includes(w))) continue;
    const plain = name.replace(/\s*\(.*?\)/g, '');
    const parts = plain.split(',').map((p) => p.trim());
    const isFood = (part: string | undefined) => words.some((w) => part === w || part === `${w}s` || part === `${w}es`);
    const head = parts[0];
    // USDA files some foods under a group, e.g. "Fish, salmon, ..." or "Cheese, cheddar".
    let score = isFood(head) ? 0 : isFood(parts[1]) ? 100 : startsWord.test(plain) ? 150 : plain.startsWith(first) ? 400 : 1000;
    if (words.length > 1 && plain.startsWith(typed.join(' '))) score = Math.min(score, 0); // "peanut butter, ..."
    score -= 20 * words.filter((w) => parts.some((p) => p === w || p === `${w}s` || p === `${w}es`)).length;
    if (words.some((w) => !plain.includes(w))) score += 200; // a word only matched inside brackets
    if (parts[1] === 'whole') score -= 40;
    if (!name.includes('raw')) score += 50;
    if (PROCESSED.test(name) && !asked(PROCESSED)) score += 40;
    if (NICHE.test(name) && !asked(NICHE)) score += 600;
    if (/\b[A-Z]{3,}\b/.test(r[1].replace(/\s*\(.*?\)/g, ''))) score += 300; // brand names are written in capitals
    hits.push({ r, score: score + plain.length });
  }
  return hits.sort((a, b) => a.score - b.score).slice(0, limit).map((h) => usdaRowToFood(h.r));
}
