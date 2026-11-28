import { db } from './db';
import { addWater, addWeight, deleteAllData, exportAll, saveProfile, undoLastWater } from './repo';
import { defaultProfile } from '../screens/Onboarding';

beforeEach(async () => {
  await deleteAllData();
});

describe('repo', () => {
  it('records target history only when targets change', async () => {
    const targets = {
      trainingDay: { kcal: 2500, proteinG: 170, carbsG: 280, fatG: 70, fiberG: 35 },
      restDay: { kcal: 2200, proteinG: 170, carbsG: 210, fatG: 61, fiberG: 31 },
      waterMl: 3000,
    };
    await saveProfile({ ...defaultProfile(), targets, onboardingComplete: true });
    await saveProfile({ ...defaultProfile(), units: 'imperial', targets, onboardingComplete: true }, 'Units changed');
    expect(await db.targetHistory.count()).toBe(1);
    expect((await db.profile.get('me'))?.units).toBe('imperial');
  });

  it('adds and undoes water for a day', async () => {
    await addWater(250, '2026-11-28');
    await addWater(500, '2026-11-28');
    await undoLastWater('2026-11-28');
    const logs = await db.water.where('day').equals('2026-11-28').toArray();
    expect(logs.map((l) => l.ml)).toEqual([250]);
  });

  it('exports everything as JSON and deletes everything', async () => {
    await addWeight(82.4, '2026-11-28');
    const exported = JSON.parse(await exportAll());
    expect(exported.app).toBe('Built Beyond Reps');
    expect(exported.weight[0].kg).toBe(82.4);
    await deleteAllData();
    expect(await db.weight.count()).toBe(0);
  });
});
