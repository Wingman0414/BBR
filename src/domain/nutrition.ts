/**
 * Food and diary logic, framework-free. Nutrients on a food are stored per `baseAmount`
 * of its base unit (grams, millilitres, or one serving when the weight is unknown).
 */

export interface Nutrients {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
  sugarG?: number;
  satFatG?: number;
  sodiumMg?: number;
  // Vitamins and minerals (v0.8). Unknown for many foods, so always optional.
  potassiumMg?: number;
  calciumMg?: number;
  ironMg?: number;
  magnesiumMg?: number;
  zincMg?: number;
  vitAMcg?: number;
  vitCMg?: number;
  vitDMcg?: number;
  vitEMg?: number;
  vitKMcg?: number;
  b12Mcg?: number;
  folateMcg?: number;
}

/** Vitamins and minerals, in display order. */
export const MICROS = ['potassiumMg', 'calciumMg', 'ironMg', 'magnesiumMg', 'zincMg', 'vitAMcg', 'vitCMg', 'vitDMcg', 'vitEMg', 'vitKMcg', 'b12Mcg', 'folateMcg'] as const;
export type MicroKey = (typeof MICROS)[number];

export type FoodSource = 'custom' | 'recipe' | 'usda' | 'off';
export const SOURCE_LABEL: Record<FoodSource, string> = { custom: 'Your food', recipe: 'Your recipe', usda: 'USDA', off: 'Open Food Facts' };

export interface Serving {
  label: string;
  /** Size of this serving in the food's base unit. */
  amount: number;
}

export interface Food {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  source: FoodSource;
  baseUnit: 'g' | 'ml' | 'serving';
  /** Nutrients are given for this many base units (100 for g/ml, 1 for serving). */
  baseAmount: number;
  nutrients: Nutrients;
  servings: Serving[];
  updatedAt: number;
}

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snacks'];
export const MEAL_LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' };

export interface DiaryEntryLike {
  meal: Meal;
  /** Snapshot for this entry, so editing a food later never rewrites the past. */
  nutrients: Nutrients;
}

const KEYS: (keyof Nutrients)[] = ['kcal', 'proteinG', 'carbsG', 'fatG', 'fiberG', 'sugarG', 'satFatG', 'sodiumMg', ...MICROS];

export const ZERO: Nutrients = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, sugarG: 0, satFatG: 0, sodiumMg: 0 };

/** Nutrients for `quantity` × a serving of `servingAmount` base units. Unknown values stay unknown. */
export function scaleNutrients(food: Pick<Food, 'nutrients' | 'baseAmount'>, servingAmount: number, quantity: number): Nutrients {
  const f = (servingAmount * quantity) / food.baseAmount;
  const out = { ...ZERO } as Nutrients;
  for (const k of KEYS) {
    const v = food.nutrients[k];
    if (v === undefined) delete out[k];
    else out[k] = round1(v * f);
  }
  return out;
}

export function sumNutrients(list: Nutrients[]): Nutrients {
  const out = { ...ZERO };
  for (const n of list) {
    for (const k of KEYS) {
      if ((MICROS as readonly string[]).includes(k) && n[k] === undefined) continue; // micros stay unknown unless some food has them
      out[k] = round1((out[k] ?? 0) + (n[k] ?? 0));
    }
  }
  return out;
}

export const round1 = (v: number) => Math.round(v * 10) / 10;

export function totalsByMeal(entries: DiaryEntryLike[]): Record<Meal, Nutrients> {
  return Object.fromEntries(MEALS.map((m) => [m, sumNutrients(entries.filter((e) => e.meal === m).map((e) => e.nutrients))])) as Record<Meal, Nutrients>;
}

/**
 * Calories implied by the macros (4/4/9). Labels round, so only a large gap is worth a warning.
 * Returns the implied kcal when it differs from the stated kcal by more than 20% and 40 kcal.
 */
export function macroMismatch(n: Pick<Nutrients, 'kcal' | 'proteinG' | 'carbsG' | 'fatG'>): number | null {
  const implied = n.proteinG * 4 + n.carbsG * 4 + n.fatG * 9;
  const diff = Math.abs(implied - n.kcal);
  return diff > 40 && diff > 0.2 * Math.max(n.kcal, implied) ? Math.round(implied) : null;
}

/** Build a custom food from a nutrition label (values per one serving). */
export function foodFromLabel(input: {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  servingLabel: string;
  servingGrams?: number;
  perServing: Nutrients;
}): Food {
  const { servingGrams, perServing } = input;
  const label = input.servingLabel.trim() || '1 serving';
  if (servingGrams && servingGrams > 0) {
    const per100 = scaleNutrients({ nutrients: perServing, baseAmount: servingGrams }, 100, 1);
    return {
      id: input.id, name: input.name, brand: input.brand, barcode: input.barcode, source: 'custom',
      baseUnit: 'g', baseAmount: 100, nutrients: per100,
      servings: [{ label: `${label} (${servingGrams} g)`, amount: servingGrams }, { label: 'g', amount: 1 }],
      updatedAt: Date.now(),
    };
  }
  return {
    id: input.id, name: input.name, brand: input.brand, barcode: input.barcode, source: 'custom',
    baseUnit: 'serving', baseAmount: 1, nutrients: perServing,
    servings: [{ label, amount: 1 }],
    updatedAt: Date.now(),
  };
}

/** Training day if a workout was done or is running that day; the user can override. */
export function dayType(override: 'training' | 'rest' | undefined, hasWorkout: boolean): 'training' | 'rest' {
  return override ?? (hasWorkout ? 'training' : 'rest');
}

export function searchFoods<T extends Pick<Food, 'name' | 'brand'>>(list: T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list
    .filter((f) => words.every((w) => `${f.name} ${f.brand ?? ''}`.toLowerCase().includes(w)))
    .sort((a, b) => Number(!a.name.toLowerCase().startsWith(words[0]!)) - Number(!b.name.toLowerCase().startsWith(words[0]!)) || a.name.length - b.name.length);
}

export interface Ingredient {
  foodId: string;
  foodName: string;
  quantity: number;
  servingLabel: string;
  servingAmount: number;
  /** Snapshot for this amount. */
  nutrients: Nutrients;
}

export interface Recipe {
  id: string;
  name: string;
  ingredients: Ingredient[];
  /** How many portions the batch makes. */
  portions: number;
  /** Weight of the whole cooked batch, for logging by grams. */
  cookedWeightG?: number;
  /** Method, one step each (v0.9i). Older recipes have none. */
  steps?: string[];
  notes: string;
  updatedAt: number;
}

/** A line that starts a new step: "1.", "2)", "Step 3:", or a bullet. "30 minutes…" is not one. */
const STEP_MARK = /^\s*(?:step\s*\d+\s*[.:)-]?\s*|\d+\s*[.)]\s+|[-*•]\s+)/i;

/**
 * Steps typed or pasted one per line. Text copied from a page often wraps a step over several
 * lines, so when the steps are numbered or bulleted, only a numbered or bulleted line starts a
 * new step; otherwise a line starts one only after a line that ends a sentence. Numbering and
 * bullets are dropped, blank lines are not steps.
 */
export function splitSteps(text: string): string[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const marked = lines.filter((l) => STEP_MARK.test(l)).length >= 2;
  const steps: string[] = [];
  for (const line of lines) {
    const isMarked = STEP_MARK.test(line);
    const body = line.replace(STEP_MARK, '').trim();
    if (!body) continue;
    const prev = steps.at(-1);
    const startsNew = !prev || (marked ? isMarked : isMarked || (/[.!?:)]["”’]?$/.test(prev) && !/^[a-z]/.test(body)));
    if (startsNew) steps.push(body);
    else steps[steps.length - 1] = `${prev} ${body}`;
  }
  return steps.slice(0, 60).map((l) => l.slice(0, 1000));
}

/** An ingredient amount for a multiple of the batch, rounded for reading. */
export function scaledAmount(i: Pick<Ingredient, 'quantity' | 'servingLabel'>, times: number): string {
  const q = i.quantity * times;
  return amountText(q >= 20 ? Math.round(q) : Math.round(q * 100) / 100, i.servingLabel);
}

export const recipeTotals = (r: Pick<Recipe, 'ingredients'>) => sumNutrients(r.ingredients.map((i) => i.nutrients));

export function perPortion(r: Pick<Recipe, 'ingredients' | 'portions'>): Nutrients {
  return scaleNutrients({ nutrients: recipeTotals(r), baseAmount: Math.max(1, r.portions) }, 1, 1);
}

export const recipeFoodId = (recipeId: string) => `recipe-${recipeId}`;

/**
 * The loggable food for a recipe. With a cooked weight it is stored per 100 g of cooked food,
 * so a portion or any weighed amount can be logged; without one, per portion.
 */
export function recipeToFood(r: Recipe): Food {
  const total = recipeTotals(r);
  const portions = Math.max(1, r.portions);
  if (r.cookedWeightG && r.cookedWeightG > 0) {
    const portionG = Math.round((r.cookedWeightG / portions) * 10) / 10;
    return {
      id: recipeFoodId(r.id), name: r.name, source: 'recipe', baseUnit: 'g', baseAmount: 100,
      nutrients: scaleNutrients({ nutrients: total, baseAmount: r.cookedWeightG }, 100, 1),
      servings: [{ label: `portion (${portionG} g)`, amount: r.cookedWeightG / portions }, { label: 'g cooked', amount: 1 }],
      updatedAt: Date.now(),
    };
  }
  return {
    id: recipeFoodId(r.id), name: r.name, source: 'recipe', baseUnit: 'serving', baseAmount: 1,
    nutrients: perPortion(r),
    servings: [{ label: 'portion', amount: 1 }],
    updatedAt: Date.now(),
  };
}

/** "2 × 1 scoop (30 g)", or "300 g" for plain weights. */
export function amountText(quantity: number, servingLabel: string): string {
  return /^(g|ml|g cooked|oz|fl oz)$/.test(servingLabel) ? `${quantity} ${servingLabel}` : `${quantity} × ${servingLabel}`;
}

export interface UnitOption {
  label: string;
  /** Size of one of this unit in the food's base unit (g or ml). */
  amount: number;
}

const OZ_G = 28.349523125;
const FL_OZ_ML = 29.5735295625;

/**
 * v0.9l: units a logged food can be changed to: its own servings, plus grams and ounces
 * (or ml and fl oz) when the food is measured by weight or volume. The entry's current serving comes first.
 */
export function unitOptions(current: UnitOption, food?: Pick<Food, 'baseUnit' | 'servings'>): UnitOption[] {
  const out: UnitOption[] = [current];
  const add = (o: UnitOption) => {
    if (o.amount > 0 && !out.some((x) => x.label === o.label)) out.push(o);
  };
  for (const s of food?.servings ?? []) add({ label: s.label, amount: s.amount });
  if (food?.baseUnit === 'g') {
    add({ label: 'g', amount: 1 });
    add({ label: 'oz', amount: OZ_G });
  } else if (food?.baseUnit === 'ml') {
    add({ label: 'ml', amount: 1 });
    add({ label: 'fl oz', amount: FL_OZ_ML });
  }
  return out;
}

/** The same amount of food in another unit, rounded for typing (whole grams or ml, else 2 decimals). */
export function convertAmount(quantity: number, from: UnitOption, to: UnitOption): number {
  const q = (quantity * from.amount) / to.amount;
  return to.label === 'g' || to.label === 'ml' ? Math.round(q) : Math.round(q * 100) / 100;
}
