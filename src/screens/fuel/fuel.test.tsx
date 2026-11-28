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
    await user.click(await screen.findByRole('button', { name: 'My foods' }));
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
