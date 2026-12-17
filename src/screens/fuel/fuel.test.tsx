import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { deleteAllData, saveProfile } from '../../data/repo';
import { defaultProfile } from '../Onboarding';
import { addDays, localDay } from '../../domain/dates';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

const targets = { trainingDay: { kcal: 2500, proteinG: 170, carbsG: 290, fatG: 75, fiberG: 35 }, restDay: { kcal: 2400, proteinG: 170, carbsG: 265, fatG: 75, fiberG: 34 }, waterMl: 3000 };

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets });
});

describe('food diary', () => {
  it('creates a food from a label, logs it, and shows what is left', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    renderAt('/fuel');
    expect(await screen.findByText('Rest day target')).toBeInTheDocument();
    expect(screen.getByText('2,400')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Add food to Breakfast' }));
    await user.click(await screen.findByRole('link', { name: '+ Create food' }));
    await user.type(await screen.findByLabelText('Name'), 'Whey protein');
    await user.clear(screen.getByLabelText('Serving on the label'));
    await user.type(screen.getByLabelText('Serving on the label'), '1 scoop');
    await user.type(screen.getByLabelText('Serving weight in grams'), '30');
    await user.type(screen.getByLabelText('Calories in kcal'), '120');
    await user.type(screen.getByLabelText('Protein in g'), '24');
    await user.type(screen.getByLabelText('Carbs in g'), '3');
    await user.type(screen.getByLabelText('Fat in g'), '1.5');
    expect(screen.queryByText(/Check the label/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save food' }));

    // Back on Add food, the new food is under My foods.
    await user.click(await screen.findByRole('button', { name: 'My foods and recipes' }));
    await user.click(await screen.findByRole('button', { name: /Whey protein/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Whey protein' });
    await user.clear(within(sheet).getByLabelText('Amount'));
    await user.type(within(sheet).getByLabelText('Amount'), '2');
    expect(within(sheet).getByText('240')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Add to Breakfast' }));
    expect(await screen.findByText('Added Whey protein to Breakfast')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Done' }));

    expect(await screen.findByText('2,160')).toBeInTheDocument(); // 2400 - 240
    expect(screen.getByText(/2 × 1 scoop \(30 g\)/)).toBeInTheDocument();
  });

  it('switches to training-day targets when a workout is logged, and lets you override', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    const day = localDay();
    await db.workouts.add({ name: 'Push', status: 'done', startedAt: Date.now(), finishedAt: Date.now(), day, exercises: [], notes: '' });
    renderAt('/fuel');
    expect(await screen.findByText('Training day target')).toBeInTheDocument();
    expect(screen.getByText(/because a workout is logged/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Rest' }));
    expect(await screen.findByText('Rest day target')).toBeInTheDocument();
    expect(screen.getByText(/You set this day type/)).toBeInTheDocument();
  });

  it('warns about label mistakes, edits and removes entries with undo, and copies yesterday', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const today = localDay();
    await db.diary.add({ day: addDays(today, -1), meal: 'lunch', foodId: 'custom-rice', foodName: 'Rice bowl', source: 'custom', quantity: 1, servingLabel: '1 bowl', servingAmount: 1, nutrients: { kcal: 500, proteinG: 30, carbsG: 70, fatG: 10 }, at: 1 });
    renderAt('/fuel');
    await user.click(await screen.findByRole('button', { name: "Copy yesterday's food (1)" }));
    await user.click(await screen.findByRole('button', { name: /Rice bowl/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Rice bowl' });
    await user.clear(within(sheet).getByLabelText('Amount'));
    await user.type(within(sheet).getByLabelText('Amount'), '0.5');
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await db.diary.where('day').equals(today).first())?.nutrients.kcal).toBe(250));

    await user.click(await screen.findByRole('button', { name: /Rice bowl/ }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Rice bowl' })).getByRole('button', { name: 'Remove from diary' }));
    expect(await screen.findByText('Removed Rice bowl.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect(await db.diary.where('day').equals(today).count()).toBe(1));

    await user.click(screen.getByRole('link', { name: 'My foods' }));
    await user.click(await screen.findByRole('link', { name: '+ Create food' }));
    await user.type(await screen.findByLabelText('Calories in kcal'), '100');
    await user.type(screen.getByLabelText('Protein in g'), '20');
    await user.type(screen.getByLabelText('Carbs in g'), '20');
    await user.type(screen.getByLabelText('Fat in g'), '10');
    expect(screen.getByText(/add up to about 250 kcal/)).toBeInTheDocument();
  });
});

describe('editing a logged recipe', () => {
  it('changes the ingredients of one logged recipe without changing the recipe', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const today = localDay();
    const ingredients = [
      { foodId: 'egg', foodName: 'Egg', quantity: 4, servingLabel: '1 large (50 g)', servingAmount: 50, nutrients: { kcal: 280, proteinG: 24, carbsG: 2, fatG: 20 } },
      { foodId: 'waffle', foodName: 'Waffle mix', quantity: 126, servingLabel: 'g', servingAmount: 1, nutrients: { kcal: 440, proteinG: 28, carbsG: 76, fatG: 4 } },
    ];
    await db.recipes.put({ id: 'r1', name: 'Waffles and eggs', ingredients, portions: 2, notes: '', updatedAt: 1 });
    // One portion logged: half the batch.
    await db.diary.add({ day: today, meal: 'breakfast', foodId: 'recipe-r1', foodName: 'Waffles and eggs', source: 'recipe', quantity: 1, servingLabel: 'portion', servingAmount: 1, nutrients: { kcal: 360, proteinG: 26, carbsG: 39, fatG: 12 }, at: 1 });
    renderAt('/fuel');
    await user.click(await screen.findByRole('button', { name: /Waffles and eggs/ }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Waffles and eggs' })).getByRole('button', { name: 'Edit ingredients' }));

    const sheet = await screen.findByRole('dialog', { name: 'Edit Waffles and eggs' });
    expect(within(sheet).getByLabelText('Amount of Egg')).toHaveValue('2');
    expect(within(sheet).getByLabelText('Amount of Waffle mix')).toHaveValue('63');
    await user.clear(within(sheet).getByLabelText('Amount of Egg'));
    await user.type(within(sheet).getByLabelText('Amount of Egg'), '3');
    await user.clear(within(sheet).getByLabelText('Amount of Waffle mix'));
    await user.type(within(sheet).getByLabelText('Amount of Waffle mix'), '0');
    expect(within(sheet).getByRole('status')).toHaveTextContent('210 kcal');
    await user.click(within(sheet).getByRole('button', { name: 'Save changes' }));

    await waitFor(async () => expect((await db.diary.where('day').equals(today).first())?.nutrients).toMatchObject({ kcal: 210, proteinG: 18 }));
    const entry = (await db.diary.where('day').equals(today).first())!;
    expect(entry.ingredients).toMatchObject([{ foodName: 'Egg', quantity: 3 }]);
    expect((await db.recipes.get('r1'))?.ingredients).toEqual(ingredients);
    expect(await screen.findByText(/edited/)).toBeInTheDocument();

    // Doubling the amount afterwards doubles the edited ingredients too.
    await user.click(screen.getByRole('button', { name: /Waffles and eggs/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Waffles and eggs' });
    await user.clear(within(dialog).getByLabelText('Amount'));
    await user.type(within(dialog).getByLabelText('Amount'), '2');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await db.diary.where('day').equals(today).first())?.ingredients?.[0]?.quantity).toBe(6));
  });
});

describe('meal prep recipes', () => {
  it('builds a batch from ingredients, splits it, and logs a weighed portion', { timeout: 25000 }, async () => {
    const user = userEvent.setup();
    const { saveFood } = await import('../../data/fuel');
    const { foodFromLabel } = await import('../../domain/nutrition');
    await saveFood(foodFromLabel({ id: 'custom-chicken', name: 'Chicken breast', servingLabel: '100 g', servingGrams: 100, perServing: { kcal: 120, proteinG: 23, carbsG: 0, fatG: 2.6 } }));
    await saveFood(foodFromLabel({ id: 'custom-rice', name: 'Jasmine rice, dry', servingLabel: '45 g', servingGrams: 45, perServing: { kcal: 160, proteinG: 3, carbsG: 36, fatG: 0 } }));

    renderAt('/fuel/recipes');
    await user.click(await screen.findByRole('link', { name: '+ New recipe' }));
    await user.type(await screen.findByLabelText('Recipe name'), 'Chicken and rice');
    for (const [name, grams] of [['Chicken breast', '900'], ['Jasmine rice', '450']] as const) {
      await user.click(screen.getByRole('button', { name: '+ Add ingredient' }));
      const sheet = await screen.findByRole('dialog', { name: 'Add ingredient' });
      await user.click(within(sheet).getByRole('button', { name: new RegExp(name) }));
      const amount = within(screen.getByRole('dialog', { name: new RegExp(name) })).getByLabelText('Ingredient amount');
      await user.clear(amount);
      await user.type(amount, grams);
      await user.click(within(screen.getByRole('dialog', { name: new RegExp(name) })).getByRole('button', { name: 'Add ingredient' }));
    }
    await user.clear(screen.getByLabelText('Portions'));
    await user.type(screen.getByLabelText('Portions'), '5');
    await user.type(screen.getByLabelText('Cooked batch weight in grams'), '2000');

    const totals = screen.getByRole('region', { name: 'Recipe totals' });
    expect(within(totals).getByText('Whole batch').nextSibling).toHaveTextContent('2,680 kcal');
    expect(within(totals).getByText('Each of 5 portions (400 g)').nextSibling).toHaveTextContent('536 kcal · P 47');

    await user.click(screen.getByRole('button', { name: 'Save and log a portion' }));
    const sheet = await screen.findByRole('dialog', { name: 'Chicken and rice' });
    expect(within(sheet).getByText('Your recipe')).toBeInTheDocument();
    await user.selectOptions(within(sheet).getByRole('combobox', { name: 'Serving' }), 'g cooked');
    const amount = within(sheet).getByLabelText('Amount');
    await user.clear(amount);
    await user.type(amount, '300');
    expect(within(sheet).getByText('402')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: /Add to/ }));
    await waitFor(async () => expect((await db.diary.toArray())[0]?.nutrients.kcal).toBe(402));
  });
});

describe('recipe barcode', () => {
  it('adds a recipe ingredient by barcode', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    const { saveFood } = await import('../../data/fuel');
    const { foodFromLabel } = await import('../../domain/nutrition');
    await saveFood({ ...foodFromLabel({ id: 'custom-oats', name: 'Rolled oats', servingLabel: '40 g', servingGrams: 40, perServing: { kcal: 150, proteinG: 5, carbsG: 27, fatG: 3 } }), barcode: '0012345678905' });
    renderAt('/fuel/recipes');
    await user.click(await screen.findByRole('link', { name: '+ New recipe' }));
    await user.click(await screen.findByRole('button', { name: '+ Add ingredient' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Add ingredient' })).getByRole('button', { name: /Scan barcode/ }));
    await user.type(await screen.findByLabelText('Barcode number'), '0012345678905');
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    const sheet = await screen.findByRole('dialog', { name: 'Rolled oats' });
    await user.click(within(sheet).getByRole('button', { name: 'Add ingredient' }));
    expect(await screen.findByText(/Rolled oats/)).toBeInTheDocument();
  });
});
