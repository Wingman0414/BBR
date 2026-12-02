import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { addEntry } from '../../data/fuel';
import { deleteAllData, saveProfile } from '../../data/repo';
import { defaultProfile } from '../Onboarding';
import { addDays, localDay } from '../../domain/dates';
import type { Food } from '../../domain/nutrition';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const t = { kcal: 2400, proteinG: 170, carbsG: 265, fatG: 75, fiberG: 34 };
const food = (id: string, name: string, kcal: number, proteinG: number): Food => ({
  id, name, source: 'custom', baseUnit: 'serving', baseAmount: 1, updatedAt: 0, nutrients: { kcal, proteinG, carbsG: 10, fatG: 5 }, servings: [{ label: '1 serving', amount: 1 }],
});

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: { trainingDay: t, restDay: t, waterMl: 3000 } });
});

describe('saved meals', () => {
  it('saves a meal from the diary and logs it on another day, leaving out an item', { timeout: 20000 }, async () => {
    const yesterday = addDays(localDay(), -1);
    await addEntry(food('oats', 'Oats', 300, 10), yesterday, 'breakfast', 0, 1);
    await addEntry(food('milk', 'Milk', 120, 8), yesterday, 'breakfast', 0, 1);
    await addEntry(food('coffee', 'Coffee', 5, 0), yesterday, 'breakfast', 0, 2);
    const user = userEvent.setup();
    renderAt(`/fuel?day=${yesterday}`);

    await user.click(await screen.findByRole('button', { name: 'Save Breakfast as a meal' }));
    const sheet = await screen.findByRole('dialog', { name: 'Save as meal' });
    expect(within(sheet).getByText(/3 foods from Breakfast, 430 kcal/)).toBeInTheDocument();
    await user.type(within(sheet).getByLabelText('Meal name'), 'Usual breakfast');
    await user.click(within(sheet).getByRole('button', { name: 'Save meal' }));
    expect(await screen.findByText(/Saved "Usual breakfast"/)).toBeInTheDocument();
    expect((await db.savedMeals.toArray())[0]!.items).toHaveLength(3);

    renderAt(`/fuel/add?meal=breakfast&day=${localDay()}`);
    await user.click((await screen.findAllByRole('button', { name: 'Meals' })).at(-1)!);
    await user.click(await screen.findByRole('button', { name: /Usual breakfast/ }));
    const log = await screen.findByRole('dialog', { name: 'Usual breakfast' });
    const facts = within(log).getByRole('region', { name: 'Nutrition for this meal' });
    expect(within(facts).getByRole('rowheader', { name: 'Calories' })).toBeInTheDocument();
    expect(within(facts).getByRole('rowheader', { name: 'Carbs' })).toBeInTheDocument();
    await user.click(within(log).getByRole('checkbox', { name: /Coffee/ }));
    await user.click(within(log).getByRole('button', { name: 'Log 2 of 3 to Breakfast' }));
    expect(await screen.findByText('Added Usual breakfast to Breakfast')).toBeInTheDocument();
    const today = await db.diary.where('day').equals(localDay()).toArray();
    expect(today.map((e) => e.foodName).sort()).toEqual(['Milk', 'Oats']);
    expect(today.every((e) => e.meal === 'breakfast')).toBe(true);
  });

  it('quick adds calories and macros without a food', async () => {
    const user = userEvent.setup();
    renderAt(`/fuel/add?meal=dinner&day=${localDay()}`);
    await user.click(await screen.findByRole('button', { name: 'Quick add' }));
    const sheet = await screen.findByRole('dialog', { name: 'Quick add' });
    const add = within(sheet).getByRole('button', { name: 'Add to Dinner' });
    expect(add).toBeDisabled();
    await user.type(within(sheet).getByLabelText('Name (optional)'), 'Burrito bowl');
    await user.type(within(sheet).getByLabelText('Quick add calories'), '850');
    await user.type(within(sheet).getByLabelText('Quick add protein in g'), '45');
    await user.click(add);
    expect(await screen.findByText('Added Burrito bowl to Dinner')).toBeInTheDocument();
    const [e] = await db.diary.toArray();
    expect(e).toMatchObject({ foodName: 'Burrito bowl', meal: 'dinner', nutrients: { kcal: 850, proteinG: 45, carbsG: 0, fatG: 0 } });
  });
});
