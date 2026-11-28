/**
 * Meal plan and grocery list logic, framework-free.
 * A planned item is a food (or recipe food) with an amount, like a diary entry that has not been eaten yet.
 */
import { addDays, localDay, weekDays } from './dates';
import { recipeFoodId, scaleNutrients, type Food, type FoodSource, type Nutrients, type Recipe } from './nutrition';

export interface PlanItemLike {
  foodId: string;
  foodName: string;
  source: FoodSource;
  quantity: number;
  servingLabel: string;
  /** Serving size in the food's base unit. */
  servingAmount: number;
  /** Base unit of the food when planned, so a later change of unit is noticed. */
  baseUnit: Food['baseUnit'];
  /** Numbers when planned, used if the food is gone or its unit changed. */
  nutrients: Nutrients;
}

/** Monday of the week that holds `day`, as YYYY-MM-DD. */
export function weekStart(day: string): string {
  return localDay(weekDays(new Date(`${day}T12:00:00`))[0]!);
}

export function weekOf(day: string): string[] {
  const start = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/**
 * Planned items follow the current food, so editing a recipe updates the plan.
 * The stored numbers are used when the food is deleted or now uses a different unit.
 */
export function planNutrients(item: PlanItemLike, food: Food | undefined): Nutrients {
  if (!food || food.baseUnit !== item.baseUnit) return item.nutrients;
  return scaleNutrients(food, item.servingAmount, item.quantity);
}

export interface GroceryLine {
  /** Stable key used to remember ticks: food id plus unit. */
  key: string;
  name: string;
  /** Grams, millilitres, or a count of one serving label. */
  amount: number;
  unit: 'g' | 'ml' | 'serving';
  servingLabel?: string;
  /** Recipes and plain foods this line is for. */
  usedFor: string[];
}

export interface GroceryResult {
  lines: GroceryLine[];
  /** Recipes and how many batches the plan needs. */
  batches: { recipeId: string; name: string; portionsPlanned: number; batches: number }[];
  /** Items whose amount could not be worked out (for example a recipe that changed how it is measured). */
  unresolved: string[];
}

const RECIPE_PREFIX = 'recipe-';

/** How much of a recipe's batch a planned amount is, or null if it cannot be told. */
export function batchFraction(item: Pick<PlanItemLike, 'quantity' | 'servingAmount' | 'baseUnit'>, recipe: Recipe): number | null {
  const amount = item.quantity * item.servingAmount;
  const portions = Math.max(1, recipe.portions);
  if (item.baseUnit === 'serving') return amount / portions;
  if (item.baseUnit === 'g' && recipe.cookedWeightG && recipe.cookedWeightG > 0) return amount / recipe.cookedWeightG;
  return null;
}

/**
 * Turns planned items into a shopping list. Recipes are split into their ingredients.
 * With `wholeBatches`, each recipe is rounded up to whole batches, since meal prep cooks the whole pot.
 * Amounts are what the recipe or plan says (raw or dry weights for recipes), not package sizes.
 */
export function groceryFromPlan(
  items: PlanItemLike[],
  recipes: Map<string, Recipe>,
  foods: Map<string, Food>,
  opts: { wholeBatches: boolean } = { wholeBatches: true },
): GroceryResult {
  const lines = new Map<string, GroceryLine>();
  const unresolved: string[] = [];
  const recipeUse = new Map<string, { recipe: Recipe; fraction: number }>();

  const addFood = (foodId: string, name: string, quantity: number, servingLabel: string, servingAmount: number, usedFor: string) => {
    const food = foods.get(foodId);
    const unit = food && food.baseUnit !== 'serving' ? food.baseUnit : 'serving';
    const key = unit === 'serving' ? `${foodId}|${servingLabel}` : `${foodId}|${unit}`;
    const amount = unit === 'serving' ? quantity : quantity * servingAmount;
    const line = lines.get(key) ?? { key, name, amount: 0, unit, servingLabel: unit === 'serving' ? servingLabel : undefined, usedFor: [] };
    line.amount += amount;
    if (!line.usedFor.includes(usedFor)) line.usedFor.push(usedFor);
    lines.set(key, line);
  };

  for (const item of items) {
    if (item.source === 'recipe' && item.foodId.startsWith(RECIPE_PREFIX)) {
      const recipe = recipes.get(item.foodId.slice(RECIPE_PREFIX.length));
      const fraction = recipe ? batchFraction(item, recipe) : null;
      if (!recipe || fraction === null) {
        if (!unresolved.includes(item.foodName)) unresolved.push(item.foodName);
        continue;
      }
      const use = recipeUse.get(recipe.id) ?? { recipe, fraction: 0 };
      use.fraction += fraction;
      recipeUse.set(recipe.id, use);
    } else {
      addFood(item.foodId, item.foodName, item.quantity, item.servingLabel, item.servingAmount, item.foodName);
    }
  }

  const batches: GroceryResult['batches'] = [];
  for (const { recipe, fraction } of recipeUse.values()) {
    const scale = opts.wholeBatches ? Math.max(1, Math.ceil(fraction - 1e-9)) : fraction;
    batches.push({ recipeId: recipe.id, name: recipe.name, portionsPlanned: Math.round(fraction * Math.max(1, recipe.portions) * 10) / 10, batches: scale });
    for (const ing of recipe.ingredients) {
      // A recipe used inside another recipe is bought as its own ingredients one level down.
      const inner = ing.foodId.startsWith(RECIPE_PREFIX) ? recipes.get(ing.foodId.slice(RECIPE_PREFIX.length)) : undefined;
      if (inner && inner.id !== recipe.id) {
        const innerFood = foods.get(recipeFoodId(inner.id));
        const f = batchFraction({ quantity: ing.quantity * scale, servingAmount: ing.servingAmount, baseUnit: innerFood?.baseUnit ?? (inner.cookedWeightG ? 'g' : 'serving') }, inner);
        if (f === null) {
          if (!unresolved.includes(inner.name)) unresolved.push(inner.name);
          continue;
        }
        for (const sub of inner.ingredients) {
          if (sub.foodId.startsWith(RECIPE_PREFIX)) {
            if (!unresolved.includes(sub.foodName)) unresolved.push(sub.foodName);
            continue;
          }
          addFood(sub.foodId, sub.foodName, sub.quantity * f, sub.servingLabel, sub.servingAmount, recipe.name);
        }
        continue;
      }
      addFood(ing.foodId, ing.foodName, ing.quantity * scale, ing.servingLabel, ing.servingAmount, recipe.name);
    }
  }

  return {
    lines: [...lines.values()].sort((a, b) => a.name.localeCompare(b.name)),
    batches: batches.sort((a, b) => a.name.localeCompare(b.name)),
    unresolved,
  };
}

const trim = (n: number) => String(Math.round(n * 10) / 10);

/** "450 g (1 lb)", "2 × 1 cup", "1.5 L". Imperial adds an approximate ounce or pound figure. */
export function groceryAmountText(line: Pick<GroceryLine, 'amount' | 'unit' | 'servingLabel'>, imperial = false): string {
  if (line.unit === 'serving') return `${trim(line.amount)} × ${line.servingLabel ?? 'serving'}`;
  const metric = line.unit === 'g'
    ? line.amount >= 1000 ? `${trim(line.amount / 1000)} kg` : `${Math.round(line.amount)} g`
    : line.amount >= 1000 ? `${trim(line.amount / 1000)} L` : `${Math.round(line.amount)} ml`;
  if (!imperial) return metric;
  if (line.unit === 'g') {
    const oz = line.amount / 28.3495;
    return `${metric} (about ${oz >= 16 ? `${trim(oz / 16)} lb` : `${trim(oz)} oz`})`;
  }
  const flOz = line.amount / 29.5735;
  return `${metric} (about ${trim(flOz)} fl oz)`;
}

/** Plain text for copying into notes or a message. */
export function groceryText(title: string, lines: { name: string; amount: string; checked: boolean }[]): string {
  return [title, ...lines.filter((l) => !l.checked).map((l) => `- ${l.name}${l.amount ? `: ${l.amount}` : ''}`)].join('\n');
}

