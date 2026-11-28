import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { deleteAllData, saveProfile } from '../../data/repo';
import { saveFood, saveRecipe } from '../../data/fuel';
import { addPlanItem } from '../../data/kitchen';
import { defaultProfile } from '../Onboarding';
import { addDays, dayLabel, localDay } from '../../domain/dates';
import { weekOf } from '../../domain/kitchen';
import { foodFromLabel, recipeFoodId } from '../../domain/nutrition';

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
const chicken = foodFromLabel({ id: 'custom-chicken', name: 'Chicken breast', servingLabel: '100 g', servingGrams: 100, perServing: { kcal: 120, proteinG: 23, carbsG: 0, fatG: 2.6 } });
const rice = foodFromLabel({ id: 'custom-rice', name: 'Jasmine rice, dry', servingLabel: '45 g', servingGrams: 45, perServing: { kcal: 160, proteinG: 3, carbsG: 36, fatG: 0 } });
const g = (f: typeof chicken, grams: number) => ({ foodId: f.id, foodName: f.name, quantity: grams, servingLabel: 'g', servingAmount: 1, nutrients: { kcal: (f.nutrients.kcal * grams) / 100, proteinG: 0, carbsG: 0, fatG: 0 } });

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), units: 'metric', onboardingComplete: true, targets });
  await saveFood(chicken);
  await saveFood(rice);
  // 2,680 kcal batch, 5 portions of 400 g cooked.
  await saveRecipe({ id: 'prep', name: 'Chicken and rice', ingredients: [g(chicken, 900), g(rice, 450)], portions: 5, cookedWeightG: 2000, notes: '' });
});

describe('meal plan', () => {
  it('plans a recipe portion, shows the day total, and logs it to the diary', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const today = localDay();
    renderAt('/fuel/plan');
    await user.click(await screen.findByRole('link', { name: 'Plan food for Lunch' }));
    expect(await screen.findByRole('heading', { name: 'Plan Lunch · Today' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'My foods and recipes' }));
    await user.click(await screen.findByRole('button', { name: /Chicken and rice/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Chicken and rice' });
    await user.click(within(sheet).getByRole('button', { name: 'Plan for Lunch' }));
    expect(await screen.findByText('Planned Chicken and rice to Lunch')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Done' }));

    expect(await screen.findByText('kcal planned of 2,400')).toBeInTheDocument();
    expect(screen.getAllByText('536').length).toBeGreaterThan(0);
    expect(await db.diary.count()).toBe(0); // planning never counts as eating

    await user.click(screen.getByRole('button', { name: 'Log planned Lunch to diary' }));
    expect(await screen.findByText('Logged 1 item to the diary.')).toBeInTheDocument();
    await waitFor(async () => expect((await db.diary.where('day').equals(today).first())?.nutrients.kcal).toBe(536));
    expect(await screen.findByText(/In diary/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Log planned Lunch to diary' })).not.toBeInTheDocument();
  });

  it('repeats a day onto other days and offers planned food in the diary', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const today = localDay();
    const prepFood = (await db.foods.get(recipeFoodId('prep')))!;
    await addPlanItem(prepFood, today, 'dinner', 0, 1);
    renderAt('/fuel/plan');
    await user.click(await screen.findByRole('button', { name: 'Repeat this day…' }));
    const sheet = await screen.findByRole('dialog', { name: 'Repeat this day on' });
    const nextWeek = weekOf(addDays(today, 7));
    await user.click(within(sheet).getByRole('button', { name: dayLabel(nextWeek[0]!, today) }));
    await user.click(within(sheet).getByRole('button', { name: /Copy to 1 day/ }));
    expect(await screen.findByText('Copied to 1 day.')).toBeInTheDocument();
    expect(await db.plan.count()).toBe(2);

    // The diary offers today's planned dinner.
    await user.click(screen.getByRole('link', { name: 'Diary' }));
    await user.click(await screen.findByRole('button', { name: 'Log planned Dinner' }));
    await waitFor(async () => expect(await db.diary.count()).toBe(1));
    // Deleting the diary entry makes the plan item loggable again.
    await act(async () => { await db.diary.clear(); });
    expect(await screen.findByRole('button', { name: 'Log planned Dinner' })).toBeInTheDocument();
  });
});

describe('grocery list', () => {
  it('turns planned portions into ingredients, remembers ticks, and keeps your own items', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const week = weekOf(localDay());
    const prepFood = (await db.foods.get(recipeFoodId('prep')))!;
    // Six portions this week: more than one batch of five.
    for (const day of week.slice(0, 6)) await addPlanItem(prepFood, day, 'lunch', 0, 1);
    await addPlanItem(chicken, week[6]!, 'dinner', 1, 200);
    renderAt(`/fuel/grocery?week=${week[0]}`);

    const batches = await screen.findByRole('region', { name: 'Recipes to cook' });
    expect(within(batches).getByText('6 portions planned')).toBeInTheDocument();
    expect(within(batches).getByText('2 batches')).toBeInTheDocument();
    const plan = screen.getByRole('region', { name: 'From your plan' });
    expect(within(plan).getByText('2 kg')).toBeInTheDocument(); // 1,800 g in the batches + 200 g on its own
    expect(within(plan).getByText('900 g')).toBeInTheDocument();
    expect(within(plan).getByText('For Chicken breast, Chicken and rice')).toBeInTheDocument();

    await user.click(within(batches).getByRole('button', { name: 'Exact portions' }));
    expect(within(plan).getByText('1.3 kg')).toBeInTheDocument(); // 1,080 + 200 g
    expect(within(plan).getByText('540 g')).toBeInTheDocument();

    await user.click(within(plan).getByRole('checkbox', { name: /Jasmine rice/ }));
    await waitFor(async () => expect(await db.groceryChecks.count()).toBe(1));
    expect(await screen.findByText('1 item to buy.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Add an item'), 'Foil');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Foil')).toBeInTheDocument();
    expect(await screen.findByText('2 items to buy.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Untick all' }));
    expect(await screen.findByText('3 items to buy.')).toBeInTheDocument();
    expect(await db.groceryExtras.count()).toBe(1);
  });
});
