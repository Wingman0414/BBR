/**
 * v0.9h: build a recipe from pasted text (a recipe copied from a website, a note or a chat).
 * Everything runs on the device. Matching an ingredient line to a food, and turning cups or
 * "3 eggs" into an amount, are guesses, so the person always reviews them before anything is added.
 */
import { scaleNutrients, type Food, type Ingredient } from './nutrition';

export type UnitKind = 'mass' | 'volume' | 'count';

export interface IngredientLine {
  /** The line as pasted, tidied of bullets. */
  raw: string;
  /** The food part, e.g. "chicken breast" from "2 boneless skinless chicken breasts, diced". */
  name: string;
  quantity?: number;
  /** Normalised unit: g, ml, cup, tbsp, tsp, or a count word such as clove, slice or can. */
  unit?: string;
  /** For mass and volume: grams or millilitres per one unit. */
  unitKind?: UnitKind;
  /** A size word in the line (large, medium, small), used to pick a portion. */
  size?: string;
  /** Extra search words tried first: "canned" for a can of something, "meat only" for skinless meat. */
  hint?: string;
}

export interface ParsedRecipe {
  title?: string;
  /** "Serves 4", "Makes 6 portions", "Yield: 4 servings". */
  portions?: number;
  ingredients: IngredientLine[];
  /** Steps found after a Method or Instructions heading. */
  steps?: string;
}

const MAX_LINES = 60;

/* ---------- reading amounts ---------- */

const FRACTIONS: Record<string, number> = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅕': 0.2, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875, '⅙': 1 / 6 };
const FRAC = Object.keys(FRACTIONS).join('');

/** Grams per unit for mass, millilitres per unit for volume (US kitchen measures). */
const UNITS: { re: RegExp; unit: string; kind: UnitKind; factor: number }[] = [
  { re: /^(?:kg|kgs|kilo|kilos|kilograms?)\b/, unit: 'g', kind: 'mass', factor: 1000 },
  { re: /^(?:g|gr|grams?|grammes?)\b/, unit: 'g', kind: 'mass', factor: 1 },
  { re: /^(?:fl\.?\s*oz|fluid\s+ounces?)\b/, unit: 'ml', kind: 'volume', factor: 29.57 },
  { re: /^(?:oz|ounces?)\b/, unit: 'g', kind: 'mass', factor: 28.35 },
  { re: /^(?:lb|lbs|pounds?)\b/, unit: 'g', kind: 'mass', factor: 453.6 },
  { re: /^(?:ml|millilit(?:er|re)s?)\b/, unit: 'ml', kind: 'volume', factor: 1 },
  { re: /^(?:l|lit(?:er|re)s?)\b/, unit: 'ml', kind: 'volume', factor: 1000 },
  { re: /^(?:cups?|c)\b/, unit: 'cup', kind: 'volume', factor: 236.6 },
  { re: /^(?:tbsps?|tbs|tbl|tablespoons?|T)\b/, unit: 'tbsp', kind: 'volume', factor: 14.79 },
  { re: /^(?:tsps?|teaspoons?|t)\b/, unit: 'tsp', kind: 'volume', factor: 4.93 },
  { re: /^(?:quarts?|qt)\b/, unit: 'quart', kind: 'volume', factor: 946 },
  { re: /^(?:pints?|pt)\b/, unit: 'pint', kind: 'volume', factor: 473 },
  { re: /^pinch(?:es)?\b/, unit: 'tsp', kind: 'volume', factor: 4.93 / 16 },
  { re: /^dash(?:es)?\b/, unit: 'tsp', kind: 'volume', factor: 4.93 / 8 },
];
/** Words that count things; a matching USDA portion ("1 clove (3 g)") gives their weight. */
const COUNT_UNITS = ['clove', 'slice', 'stick', 'can', 'tin', 'jar', 'package', 'packet', 'bunch', 'head', 'sprig', 'stalk', 'fillet', 'piece', 'leaf', 'scoop', 'breast', 'thigh', 'link'];
const COUNT_RE = new RegExp(`^(${COUNT_UNITS.join('|')})(?:e?s|ves)?\\b`, 'i');
const SIZES = ['large', 'medium', 'small', 'extra large', 'jumbo'];

/** "1 1/2", "1½", "½", "1.5", "2-3" (the first), "2 to 3". Returns the number and what follows. */
export function readQuantity(text: string): { quantity: number; rest: string } | null {
  const t = text.trim();
  let q = 0;
  let m: RegExpExecArray | null;
  if ((m = /^(\d+)\s+(\d+)\s*\/\s*(\d+)/.exec(t))) q = Number(m[1]) + Number(m[2]) / Number(m[3]);
  else if ((m = /^(\d+)\s*\/\s*(\d+)/.exec(t))) q = Number(m[1]) / Number(m[2]);
  else if ((m = new RegExp(`^(\\d+)?\\s*([${FRAC}])`).exec(t))) q = (m[1] ? Number(m[1]) : 0) + FRACTIONS[m[2]!]!;
  else if ((m = /^(\d+(?:[.,]\d+)?)/.exec(t))) q = Number(m[1]!.replace(',', '.'));
  if (!m || !(q > 0) || !Number.isFinite(q)) return null;
  // A range ("2-3", "2 to 3"): keep the first number.
  const rest = t.slice(m[0].length).replace(new RegExp(`^\\s*(?:-|–|—|to|or)\\s*[\\d${FRAC}][\\d./${FRAC}]*`, 'i'), '');
  return { quantity: Math.round(q * 1000) / 1000, rest };
}

/** Reads a unit at the start of `text`. */
function readUnit(text: string): { unit: string; kind: UnitKind; factor: number; rest: string } | null {
  const t = text.trim().replace(/^of\s+/i, '');
  for (const u of UNITS) {
    // A capital T means tablespoon and a lower-case t teaspoon; every other unit ignores case.
    const re = u.unit === 'tbsp' || u.unit === 'tsp' ? u.re : new RegExp(u.re.source, 'i');
    const lower = u.unit === 'tbsp' || u.unit === 'tsp' ? t.replace(/^(tbsps?|tbs|tbl|tablespoons?|tsps?|teaspoons?)\b/i, (w) => w.toLowerCase()) : t;
    const m = re.exec(lower);
    if (m) return { unit: u.unit, kind: u.kind, factor: u.factor, rest: lower.slice(m[0].length).replace(/^\.\s*/, '').replace(/^\s*of\s+/i, '') };
  }
  return null;
}

/* ---------- reading lines ---------- */

const clean = (s: string) =>
  s
    .replace(/\*\*|__|`/g, '')
    .replace(/^\s*(?:[-*•▢☐□✓◦·]|\d+[.)](?=\s))\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Words that describe preparation, not the food. */
const PREP = /\b(?:fresh(?:ly)?|finely|roughly|coarsely|thinly|chopped|diced|minced|sliced|grated|shredded|crushed|cubed|peeled|trimmed|rinsed|drained|melted|softened|beaten|boneless|skinless|packed|heaping|level|optional|divided|to taste|as needed|for serving|for garnish|about|approx(?:imately)?\.?|plus more|room temperature|uncooked|organic)\b/gi;

/** The food part of an ingredient line: no brackets, prep words or anything after a comma. */
export function foodName(text: string): string {
  return text
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .split(/,|;| - | – | — /)[0]!
    .replace(PREP, ' ')
    .replace(/\b(?:extra[\s-]virgin)\b/gi, ' ')
    .replace(/^\s*(?:of|a|an)\s+/i, '')
    .replace(/\s+/g, ' ')
    .replace(/[\s.:]+$/, '')
    .trim();
}

/** "2 (14 oz) cans tomatoes": a pack size in brackets right after the number. */
function packSize(rest: string): { factor: number; unit: string; kind: UnitKind; rest: string; canned: boolean } | null {
  const m = /^\s*\(([^)]*)\)\s*/.exec(rest);
  if (!m) return null;
  const q = readQuantity(m[1]!);
  const u = q && readUnit(q.rest);
  if (!q || !u || u.kind !== 'mass' && u.kind !== 'volume') return null;
  const box = /^\s*(?:(cans?|tins?)|jars?|packages?|packets?|bags?|boxes|box|containers?|cartons?|bottles?)\b\s*/i.exec(rest.slice(m[0].length));
  return { factor: q.quantity * u.factor, unit: u.unit, kind: u.kind, rest: rest.slice(m[0].length + (box?.[0].length ?? 0)), canned: !!box?.[1] };
}

/** One ingredient from text that starts with its amount. */
function readAmountFirst(text: string): IngredientLine | null {
  const q = readQuantity(text);
  if (!q) return null;
  let quantity = q.quantity;
  let rest = q.rest;
  let unit: string | undefined;
  let unitKind: UnitKind | undefined;
  const hints: string[] = [];
  if (/\b(?:canned|cans?|tins?|tinned)\b/i.test(rest)) hints.push('canned');
  if (/\bskinless\b/i.test(rest)) hints.push('meat only');

  const pack = packSize(rest);
  if (pack) {
    quantity = quantity * pack.factor;
    unit = pack.unit;
    unitKind = pack.kind;
    rest = pack.rest;
  } else {
    const u = readUnit(rest);
    if (u) {
      quantity = quantity * u.factor;
      unit = u.unit;
      unitKind = u.kind;
      rest = u.rest;
      // "1 cup (185 g) rice": a weight in brackets is more exact than a cup.
      const g = /^\s*\(([^)]*)\)/.exec(rest);
      const gq = g && readQuantity(g[1]!);
      const gu = gq && readUnit(gq.rest);
      if (gq && gu && gu.kind === 'mass') {
        quantity = gq.quantity * gu.factor;
        unit = 'g';
        unitKind = 'mass';
        rest = rest.slice(g![0].length);
      }
      if (unitKind === 'volume' && (unit === 'quart' || unit === 'pint')) unit = 'ml';
    }
  }
  if (!unit) {
    const sizeAt = SIZES.find((s) => new RegExp(`^${s}\\b`, 'i').test(rest.trim()));
    const afterSize = sizeAt ? rest.trim().slice(sizeAt.length).trim() : rest.trim();
    const c = COUNT_RE.exec(afterSize);
    if (c) {
      unit = c[1]!.toLowerCase();
      unitKind = 'count';
      rest = `${sizeAt ?? ''} ${afterSize.slice(c[0].length)}`.replace(/^\s*of\s+/i, ' ');
    } else unitKind = 'count';
  }
  const size = SIZES.find((s) => new RegExp(`\\b${s}\\b`, 'i').test(rest));
  const name = foodName(rest.replace(new RegExp(`\\b(?:${SIZES.join('|')})\\b`, 'gi'), ' '));
  if (!/[a-z]/i.test(name)) return null;
  const hint = [...new Set(hints)].join(' ');
  return { raw: text, name, quantity: Math.round(quantity * 100) / 100, unit, unitKind, ...(size ? { size } : {}), ...(hint ? { hint } : {}) };
}

/** One ingredient line, or null when the line is not one. */
export function readIngredient(line: string): IngredientLine | null {
  const text = clean(line);
  if (!text || /^\|?\s*:?-{3,}/.test(text)) return null;
  // A table row: "| Chicken breast | 500 g |" or tab-separated.
  if (/\t|\|/.test(line)) {
    const cells = line.split(/\t|\|/).map(clean).filter(Boolean);
    const amountAt = cells.findIndex((c) => readQuantity(c) !== null);
    const nameCell = cells.find((c, i) => i !== amountAt && /[a-z]/i.test(c));
    if (amountAt >= 0 && nameCell) {
      const got = readAmountFirst(`${cells[amountAt]} ${nameCell}`);
      if (got) return { ...got, raw: cells.join(' · ') };
    }
    return null;
  }
  const first = readAmountFirst(text);
  if (first) return first;
  // "Chicken breast: 500 g" or "Olive oil – 1 tbsp".
  const tail = new RegExp(`^(.*?[a-z].*?)\\s*(?::|–|—| - |=)\\s*([\\d${FRAC}].*)$`, 'i').exec(text);
  if (tail) {
    const got = readAmountFirst(`${tail[2]} ${tail[1]}`);
    if (got) return { ...got, raw: text };
  }
  return null;
}

const HEADING = /^(?:#+\s*)?/;
const INGREDIENTS_HEAD = /^(?:ingredients?|you(?:'|’)ll need|what you need|shopping list)\b.*:?$/i;
const STEPS_HEAD = /^(?:instructions?|directions?|method|steps?|preparation|how to make(?: it)?|to make)\b.*:?$/i;
const NOT_INGREDIENTS = /^(?:notes?|nutrition|equipment|tips?)\b.*:?$/i;
const PORTIONS = /\b(?:serves|servings?|portions?|makes|yield(?:s)?)\b\s*:?\s*(?:about\s+)?(\d{1,2})\b|\b(\d{1,2})\s+(?:servings|portions)\b/i;

/** Reads a pasted recipe: its name, portions, ingredient lines and any steps. */
export function parseRecipe(text: string): ParsedRecipe {
  const lines = text.split(/\r?\n/);
  const heads = lines.map((l) => clean(l).replace(HEADING, '').replace(/\*|_/g, '').trim());
  const hasIngredientsHead = heads.some((h) => INGREDIENTS_HEAD.test(h) && h.length < 40);
  let section: 'intro' | 'ingredients' | 'steps' | 'other' = hasIngredientsHead ? 'intro' : 'ingredients';
  let title: string | undefined;
  let portions: number | undefined;
  const ingredients: IngredientLine[] = [];
  const steps: string[] = [];

  for (const [i, raw] of lines.entries()) {
    const head = heads[i]!;
    if (!head) continue;
    if (head.length < 40 && INGREDIENTS_HEAD.test(head)) { section = 'ingredients'; continue; }
    if (head.length < 40 && STEPS_HEAD.test(head)) { section = 'steps'; continue; }
    if (head.length < 30 && NOT_INGREDIENTS.test(head)) { section = 'other'; continue; }
    const p = !portions && head.length < 60 ? PORTIONS.exec(head) : null;
    if (p) {
      portions = Number(p[1] ?? p[2]);
      continue;
    }
    if (section === 'steps') {
      // Keep "1." and bullets: they show where each step starts when a step wraps over lines.
      steps.push(raw.replace(/\*\*|__|`/g, '').trim());
      continue;
    }
    if (section === 'ingredients') {
      const ing = readIngredient(raw);
      if (ing) {
        if (ingredients.length < MAX_LINES) ingredients.push(ing);
        continue;
      }
      // With an Ingredients heading, a line with no amount ("Salt and pepper") is still an ingredient.
      if (hasIngredientsHead && head.length <= 60 && !/:$/.test(head) && /[a-z]/i.test(head)) {
        const name = foodName(clean(raw));
        if (name && ingredients.length < MAX_LINES) ingredients.push({ raw: clean(raw), name });
        continue;
      }
    }
    // The first short line before any ingredient, without numbers, names the recipe.
    if (!title && ingredients.length === 0 && head.length <= 70 && !/\d/.test(head) && !/^(?:here|sure|i'?d|this)\b/i.test(head) && !/[.!?]$/.test(head)) title = head;
  }
  return { title, portions: portions && portions > 0 && portions <= 50 ? portions : undefined, ingredients, steps: steps.length ? steps.join('\n') : undefined };
}

/* ---------- matching a line to a food ---------- */

const stem = (w: string) => (w.length > 4 && /(oes|ches|shes|sses)$/.test(w) ? w.slice(0, -2) : w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/** Search words for a food name; small connecting words are dropped. */
export function queryWords(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !['of', 'and', 'or', 'the', 'a', 'an', 'with', 'for', 'into', 'in'].includes(w))
    .map(stem)
    .slice(0, 6);
}

const FLAVOURS = ['strawberry', 'vanilla', 'chocolate', 'blueberry', 'raspberry', 'peach', 'cherry', 'honey', 'fruit', 'flavored', 'sweetened', 'with salt'];

export interface FoodMatch {
  foods: Food[];
  /** sure: every word of the line matched; guess: only some did; none: nothing found. */
  confidence: 'sure' | 'guess' | 'none';
}

/**
 * Finds foods for a line. `search` is a word search (your foods first, then USDA); when the whole
 * name finds nothing, fewer words are tried, keeping the last ones (the food noun is usually last).
 */
export function matchFood(name: string, search: (query: string) => Food[], limit = 5, hint?: string): FoodMatch {
  const ws = queryWords(name);
  // A recipe that does not name a flavour means the plain food: plain yogurt, not strawberry.
  const flavoured = (f: Food) => FLAVOURS.some((w) => f.name.toLowerCase().includes(w) && !ws.includes(w));
  const plainFirst = (foods: Food[]) => [...foods.filter((f) => !flavoured(f)), ...foods.filter(flavoured)];
  const find = (q: string) => plainFirst(search(q));
  if (ws.length && hint) {
    const foods = find(`${ws.join(' ')} ${hint}`);
    if (foods.length) return { foods: foods.slice(0, limit), confidence: 'sure' };
  }
  if (!ws.length) return { foods: [], confidence: 'none' };
  const tried = new Set<string>();
  for (let size = ws.length; size >= 1; size--) {
    // Every run of `size` words, latest first.
    for (let start = ws.length - size; start >= 0; start--) {
      const q = ws.slice(start, start + size).join(' ');
      if (tried.has(q)) continue;
      tried.add(q);
      const foods = find(q);
      if (foods.length) return { foods: foods.slice(0, limit), confidence: size === ws.length ? 'sure' : 'guess' };
    }
  }
  return { foods: [], confidence: 'none' };
}

/* ---------- turning the amount into a serving of the matched food ---------- */

export interface Amount {
  servingIndex: number;
  quantity: number;
}

/** "1 cup, chopped (160 g)" → { n: 1, unit: 'cup' }; "0.5 breast" → { n: 0.5, unit: 'breast' }. */
function servingUnit(label: string): { n: number; unit: string; kind: UnitKind; factor: number } | null {
  const q = readQuantity(label);
  if (!q) return null;
  const u = readUnit(q.rest.replace(/^\s*(?:x\s*)?/, ''));
  if (u) return { n: q.quantity, unit: u.unit, kind: u.kind, factor: u.factor };
  const word = /^\s*([a-z]+(?: [a-z]+)?)/i.exec(q.rest)?.[1]?.toLowerCase() ?? '';
  return { n: q.quantity, unit: word, kind: 'count', factor: 1 };
}

const gramsIndex = (food: Food) => food.servings.findIndex((s) => s.amount === 1 && /^(?:g|ml)$/.test(s.label.trim()));
const tidy = (v: number) => (v >= 20 ? Math.round(v) : Math.round(v * 10) / 10);

/**
 * The amount of `food` a line asks for, as one of its servings. Returns null when it cannot be
 * worked out (for example cups of a food with no cup portion), so the person enters it.
 */
export function resolveAmount(line: IngredientLine, food: Food): Amount | null {
  const { quantity, unitKind } = line;
  if (!quantity || !unitKind) return null;
  const base = gramsIndex(food);

  if (unitKind === 'mass') {
    if (food.baseUnit === 'g' && base >= 0) return { servingIndex: base, quantity: tidy(quantity) };
    return null;
  }

  if (unitKind === 'volume') {
    if (food.baseUnit === 'ml' && base >= 0) return { servingIndex: base, quantity: tidy(quantity) };
    // A portion measured by volume ("1 cup (185 g)") gives the food's weight per millilitre.
    // Prefer the same unit, then a portion described like the line ("1 cup, shredded" for shredded cheese).
    const raw = line.raw.toLowerCase();
    let best: { i: number; perMl: number; same: boolean; n: number; score: number } | null = null;
    food.servings.forEach((s, i) => {
      const su = servingUnit(s.label);
      if (!su || su.kind !== 'volume' || su.n <= 0) return;
      const same = su.unit === line.unit;
      const described = s.label.toLowerCase().replace(/\(.*?\)/g, '').split(/[^a-z]+/).some((w) => w.length > 3 && raw.includes(w) && !/^(?:cups?|tbsp|tablespoons?|teaspoons?)$/.test(w));
      const score = (same ? 2 : 0) + (described ? 1 : 0);
      if (!best || score > best.score) best = { i, perMl: s.amount / (su.n * su.factor), same, n: su.n, score };
    });
    if (!best) return null;
    const b = best as { i: number; perMl: number; same: boolean; n: number; score: number };
    const lineUnit = UNITS.find((u) => u.unit === line.unit && u.factor !== 4.93 / 16 && u.factor !== 4.93 / 8);
    // Same unit with a portion of one ("2 cups" and "1 cup (185 g)"): keep the portion.
    if (b.same && b.n === 1 && lineUnit) {
      const count = quantity / lineUnit.factor;
      if (Math.abs(count * 4 - Math.round(count * 4)) < 0.02) return { servingIndex: b.i, quantity: Math.round(count * 100) / 100 };
    }
    if (base < 0) return null;
    return { servingIndex: base, quantity: tidy(quantity * b.perMl) };
  }

  // A count: "3 eggs", "2 cloves garlic", "1 large onion".
  const want = line.unit;
  const counts = food.servings
    .map((s, i) => ({ s, i, su: servingUnit(s.label) }))
    .filter((x) => x.su && x.su.kind === 'count' && x.su.n > 0 && !/nlea|serving|portion|packet|oz/.test(x.su.unit));
  const pick =
    (want && counts.find((x) => x.su!.unit.includes(want))) ||
    (line.size && counts.find((x) => x.su!.unit.includes(line.size!))) ||
    (!want ? counts.find((x) => /^(?:large|medium|small|whole)/.test(x.su!.unit) || line.name.toLowerCase().includes(stem(x.su!.unit.split(' ')[0]!))) ?? (!want ? counts[0] : undefined) : undefined);
  if (pick) {
    if (pick.su!.n === 1) return { servingIndex: pick.i, quantity };
    if (base >= 0 && food.baseUnit === 'g') return { servingIndex: base, quantity: tidy((quantity * pick.s.amount) / pick.su!.n) };
  }
  if (food.baseUnit === 'serving' && !want) return { servingIndex: 0, quantity };
  return null;
}

/** The ingredient to add, with a snapshot of its nutrients. */
export function toIngredient(food: Food, amount: Amount): Ingredient | null {
  const s = food.servings[amount.servingIndex];
  if (!s || !(amount.quantity > 0)) return null;
  return { foodId: food.id, foodName: food.name, quantity: amount.quantity, servingLabel: s.label, servingAmount: s.amount, nutrients: scaleNutrients(food, s.amount, amount.quantity) };
}
