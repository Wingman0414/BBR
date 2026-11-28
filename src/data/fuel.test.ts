import { db } from './db';
import { deleteAllData, exportAll } from './repo';
import { addEntry, copyDay, recentFoods, saveFood, updateEntry } from './fuel';
import { foodFromLabel } from '../domain/nutrition';

const bar = foodFromLabel({ id: 'custom-bar', name: 'Protein bar', servingLabel: '1 bar', servingGrams: 60, perServing: { kcal: 240, proteinG: 20, carbsG: 25, fatG: 8 } });

beforeEach(async () => {
  await deleteAllData();
});

describe('diary', () => {
  it('logs a food with a nutrient snapshot that survives edits to the food', async () => {
    await saveFood(bar);
    const id = await addEntry(bar, '2026-11-28', 'snacks', 0, 2);
    await saveFood({ ...bar, nutrients: { ...bar.nutrients, kcal: 999 } });
    const e = await db.diary.get(id);
    expect(e).toMatchObject({ servingLabel: '1 bar (60 g)', quantity: 2, nutrients: { kcal: 480, proteinG: 40 } });

    await updateEntry(e!, { quantity: 1, meal: 'lunch' });
    expect(await db.diary.get(id)).toMatchObject({ meal: 'lunch', nutrients: { kcal: 240 } });
  });

  it('copies a day and lists recent foods once each', async () => {
    await addEntry(bar, '2026-11-27', 'breakfast', 1, 30);
    await addEntry(bar, '2026-11-27', 'lunch', 0, 1);
    expect(await copyDay('2026-11-27', '2026-11-28', 'breakfast')).toBe(1);
    expect(await db.diary.where('day').equals('2026-11-28').count()).toBe(1);
    // Looked-up foods are saved on first use.
    expect((await recentFoods()).map((f) => f.id)).toEqual(['custom-bar']);
    const dump = JSON.parse(await exportAll());
    expect(dump.format).toBe(3);
    expect(dump.diary).toHaveLength(3);
  });
});
