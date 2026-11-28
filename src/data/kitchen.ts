import { db, type DiaryEntry, type PlanItem } from './db';
import { planNutrients } from '../domain/kitchen';
import { scaleNutrients, type Food, type Meal } from '../domain/nutrition';

export async function addPlanItem(food: Food, day: string, meal: Meal, servingIndex: number, quantity: number): Promise<number> {
  const serving = food.servings[servingIndex] ?? food.servings[0] ?? { label: `${food.baseAmount} ${food.baseUnit}`, amount: food.baseAmount };
  // Looked-up foods are kept so the plan works offline and can be logged later.
  if (!(await db.foods.get(food.id))) await db.foods.put({ ...food, updatedAt: Date.now() });
  return (await db.plan.add({
    day,
    meal,
    foodId: food.id,
    foodName: food.name,
    brand: food.brand,
    source: food.source,
    quantity,
    servingLabel: serving.label,
    servingAmount: serving.amount,
    baseUnit: food.baseUnit,
    nutrients: scaleNutrients(food, serving.amount, quantity),
    at: Date.now(),
  })) as number;
}

export async function updatePlanItem(item: PlanItem, patch: { quantity?: number; meal?: Meal }): Promise<void> {
  const quantity = patch.quantity ?? item.quantity;
  const factor = item.quantity > 0 ? quantity / item.quantity : 0;
  await db.plan.update(item.id!, { quantity, meal: patch.meal ?? item.meal, nutrients: scaleNutrients({ nutrients: item.nutrients, baseAmount: 1 }, 1, factor) });
}

export async function deletePlanItem(id: number): Promise<PlanItem | undefined> {
  const item = await db.plan.get(id);
  await db.plan.delete(id);
  return item;
}

export async function restorePlanItem(item: PlanItem): Promise<void> {
  await db.plan.put(item);
}

/** Planned items not yet in the diary. An item counts as logged only while its diary entry still exists. */
export async function unloggedItems(day: string, meal?: Meal): Promise<PlanItem[]> {
  const items = (await db.plan.where('day').equals(day).toArray()).filter((i) => !meal || i.meal === meal);
  const entryIds = items.map((i) => i.loggedEntryId).filter((id): id is number => id !== undefined);
  const entries = await db.diary.bulkGet(entryIds);
  const alive = new Set(entries.filter((e): e is DiaryEntry => !!e).map((e) => e.id));
  return items.filter((i) => i.loggedEntryId === undefined || !alive.has(i.loggedEntryId));
}

/** Adds planned items to the diary for that day, using the food's current numbers. Returns how many were logged. */
export async function logPlanned(day: string, meal?: Meal, onlyIds?: number[]): Promise<number> {
  let items = await unloggedItems(day, meal);
  if (onlyIds) items = items.filter((i) => onlyIds.includes(i.id!));
  if (items.length === 0) return 0;
  const foods = await db.foods.bulkGet(items.map((i) => i.foodId));
  const now = Date.now();
  await db.transaction('rw', db.diary, db.plan, async () => {
    for (const [n, item] of items.entries()) {
      const food = foods[n] ?? undefined;
      const entryId = (await db.diary.add({
        day,
        meal: item.meal,
        foodId: item.foodId,
        foodName: food?.name ?? item.foodName,
        brand: item.brand,
        source: item.source,
        quantity: item.quantity,
        servingLabel: item.servingLabel,
        servingAmount: item.servingAmount,
        nutrients: planNutrients(item, food),
        at: now + n,
      })) as number;
      await db.plan.update(item.id!, { loggedEntryId: entryId });
    }
  });
  return items.length;
}

/** Copies one day's plan onto other days, adding to what they already have. */
export async function copyPlanDay(from: string, to: string[]): Promise<number> {
  const src = await db.plan.where('day').equals(from).toArray();
  const now = Date.now();
  const copies: PlanItem[] = [];
  for (const day of to) {
    if (day === from) continue;
    for (const [i, item] of src.entries()) {
      const copy: PlanItem = { ...item, day, at: now + copies.length + i };
      delete copy.id;
      delete copy.loggedEntryId;
      copies.push(copy);
    }
  }
  await db.plan.bulkAdd(copies);
  return copies.length;
}

export async function clearPlanDay(day: string): Promise<void> {
  await db.plan.where('day').equals(day).delete();
}

export async function setGroceryChecked(week: string, lineKey: string, checked: boolean): Promise<void> {
  const key = `${week}|${lineKey}`;
  if (checked) await db.groceryChecks.put({ key, week });
  else await db.groceryChecks.delete(key);
}

export async function addGroceryExtra(week: string, name: string): Promise<void> {
  const clean = name.trim();
  if (clean) await db.groceryExtras.add({ week, name: clean, checked: false, at: Date.now() });
}

export async function toggleGroceryExtra(id: number, checked: boolean): Promise<void> {
  await db.groceryExtras.update(id, { checked });
}

export async function deleteGroceryExtra(id: number): Promise<void> {
  await db.groceryExtras.delete(id);
}

/** Unticks everything on the week's list. Items you typed in stay. */
export async function resetGroceryWeek(week: string): Promise<void> {
  await db.transaction('rw', db.groceryChecks, db.groceryExtras, async () => {
    await db.groceryChecks.where('week').equals(week).delete();
    await db.groceryExtras.where('week').equals(week).modify({ checked: false });
  });
}
