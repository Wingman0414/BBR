import { db, type DiaryEntry, type SavedMeal, type SavedMealItem } from './db';
import { recipeFoodId, recipeToFood, scaleIngredient, scaleNutrients, sumNutrients, type Food, type Ingredient, type Meal, type Recipe } from '../domain/nutrition';

export async function saveFood(food: Food): Promise<string> {
  await db.foods.put({ ...food, updatedAt: Date.now() });
  return food.id;
}

export async function deleteFood(id: string): Promise<void> {
  // Diary entries keep their own snapshot, so past days are unaffected.
  await db.foods.delete(id);
}

export async function addEntry(food: Food, day: string, meal: Meal, servingIndex: number, quantity: number): Promise<number> {
  const serving = food.servings[servingIndex] ?? food.servings[0] ?? { label: `${food.baseAmount} ${food.baseUnit}`, amount: food.baseAmount };
  // Keep a copy of looked-up foods so they show in Recent and work offline.
  if (!(await db.foods.get(food.id))) await db.foods.put({ ...food, updatedAt: Date.now() });
  return (await db.diary.add({
    day,
    meal,
    foodId: food.id,
    foodName: food.name,
    brand: food.brand,
    source: food.source,
    quantity,
    servingLabel: serving.label,
    servingAmount: serving.amount,
    nutrients: scaleNutrients(food, serving.amount, quantity),
    at: Date.now(),
  })) as number;
}

/** Change amount or meal. Nutrients are rescaled from the entry's own snapshot, not the current food. */
export async function updateEntry(entry: DiaryEntry, patch: { quantity?: number; meal?: Meal }): Promise<void> {
  const quantity = patch.quantity ?? entry.quantity;
  const factor = entry.quantity > 0 ? quantity / entry.quantity : 0;
  const nutrients = scaleNutrients({ nutrients: entry.nutrients, baseAmount: 1 }, 1, factor);
  // An entry with its own ingredient list keeps that list in step with the new amount.
  const ingredients = entry.ingredients?.map((i) => scaleIngredient(i, Math.round(i.quantity * factor * 100) / 100));
  await db.diary.update(entry.id!, { quantity, meal: patch.meal ?? entry.meal, nutrients, ...(ingredients ? { ingredients } : {}) });
}

/**
 * v0.9l: change what went into one logged recipe (amounts, or leave an ingredient out) for this entry only.
 * The entry's numbers become the sum of its ingredients; the saved recipe and other days are unchanged.
 */
export async function setEntryIngredients(entry: DiaryEntry, ingredients: Ingredient[]): Promise<void> {
  const kept = ingredients.filter((i) => i.quantity > 0);
  await db.diary.update(entry.id!, { ingredients: kept, nutrients: sumNutrients(kept.map((i) => i.nutrients)) });
}

export async function deleteEntry(id: number): Promise<DiaryEntry | undefined> {
  const e = await db.diary.get(id);
  await db.diary.delete(id);
  return e;
}

export async function restoreEntry(e: DiaryEntry): Promise<void> {
  await db.diary.put(e);
}

/** Copy every entry from one day (or one meal of it) to another. */
export async function copyDay(from: string, to: string, meal?: Meal): Promise<number> {
  const src = (await db.diary.where('day').equals(from).toArray()).filter((e) => !meal || e.meal === meal);
  const now = Date.now();
  await db.diary.bulkAdd(
    src.map((e, i) => {
      const copy: DiaryEntry = { ...e, day: to, at: now + i };
      delete copy.id;
      return copy;
    }),
  );
  return src.length;
}

export async function setDayType(day: string, type: 'training' | 'rest' | null): Promise<void> {
  if (type === null) await db.dayTypes.delete(day);
  else await db.dayTypes.put({ day, type });
}

/** Foods used most recently, newest first, without duplicates. */
export async function recentFoods(limit = 30): Promise<Food[]> {
  const entries = await db.diary.orderBy('at').reverse().limit(300).toArray();
  const ids = [...new Set(entries.map((e) => e.foodId))].slice(0, limit);
  const foods = await db.foods.bulkGet(ids);
  return foods.filter((f): f is Food => !!f);
}

/** Saves a recipe and refreshes its loggable food. Past diary entries keep their own numbers. */
export async function saveRecipe(r: Omit<Recipe, 'updatedAt'>): Promise<string> {
  const recipe: Recipe = { ...r, updatedAt: Date.now() };
  await db.transaction('rw', db.recipes, db.foods, async () => {
    await db.recipes.put(recipe);
    await db.foods.put(recipeToFood(recipe));
  });
  return recipe.id;
}

export async function deleteRecipe(id: string): Promise<void> {
  await db.transaction('rw', db.recipes, db.foods, async () => {
    await db.recipes.delete(id);
    await db.foods.delete(recipeFoodId(id));
  });
}

/** Quick add: calories (and any macros) without picking a food. */
export async function addQuickEntry(day: string, meal: Meal, input: { name?: string; kcal: number; proteinG?: number; carbsG?: number; fatG?: number }): Promise<number> {
  return (await db.diary.add({
    day,
    meal,
    foodId: QUICK_ADD_ID,
    foodName: input.name?.trim() || 'Quick add',
    source: 'custom',
    quantity: 1,
    servingLabel: 'quick add',
    servingAmount: 1,
    nutrients: { kcal: Math.round(input.kcal), proteinG: input.proteinG ?? 0, carbsG: input.carbsG ?? 0, fatG: input.fatG ?? 0 },
    at: Date.now(),
  })) as number;
}
export const QUICK_ADD_ID = 'quick-add';

/** Saves the given diary entries as a meal to log again later. */
export async function saveMeal(name: string, entries: DiaryEntry[], id?: string): Promise<string> {
  const mealId = id ?? crypto.randomUUID();
  const items: SavedMealItem[] = entries.map((e) => ({
    foodId: e.foodId, foodName: e.foodName, brand: e.brand, source: e.source,
    quantity: e.quantity, servingLabel: e.servingLabel, servingAmount: e.servingAmount, nutrients: e.nutrients,
  }));
  await db.savedMeals.put({ id: mealId, name: name.trim() || 'Meal', items, updatedAt: Date.now() });
  return mealId;
}

/** Logs a saved meal (or some of its items) to a day and meal. Returns how many entries were added. */
export async function logSavedMeal(saved: SavedMeal, day: string, meal: Meal, onlyIndexes?: number[]): Promise<number> {
  const now = Date.now();
  const items = saved.items.filter((_, i) => !onlyIndexes || onlyIndexes.includes(i));
  await db.diary.bulkAdd(items.map((it, i) => ({ ...it, day, meal, at: now + i })));
  return items.length;
}

export async function deleteSavedMeal(id: string): Promise<SavedMeal | undefined> {
  const m = await db.savedMeals.get(id);
  await db.savedMeals.delete(id);
  return m;
}

export async function restoreSavedMeal(m: SavedMeal): Promise<void> {
  await db.savedMeals.put(m);
}
