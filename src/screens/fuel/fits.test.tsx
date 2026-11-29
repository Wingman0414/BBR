import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { addEntry } from '../../data/fuel';
import { deleteAllData, saveProfile } from '../../data/repo';
import { saveCheckIn } from '../../data/progress';
import { defaultProfile } from '../Onboarding';
import { localDay } from '../../domain/dates';
import type { Food } from '../../domain/nutrition';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const day = { kcal: 2400, proteinG: 170, carbsG: 265, fatG: 75, fiberG: 34 };
const targets = { trainingDay: day, restDay: day, waterMl: 3000 };
const food = (id: string, name: string, kcal: number, proteinG: number, carbsG: number, fatG: number): Food => ({
  id, name, source: 'custom', baseUnit: 'serving', baseAmount: 1, updatedAt: 0, nutrients: { kcal, proteinG, carbsG, fatG }, servings: [{ label: '1 serving', amount: 1 }],
});

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets });
});

describe('what fits', () => {
  it('suggests own foods that fit what is left and opens one at that amount', { timeout: 20000 }, async () => {
    const big = food('big', 'Big dinner', 1900, 120, 230, 60);
    await db.foods.bulkPut([big, food('shake', 'Protein shake', 160, 30, 6, 2), food('feast', 'Party platter', 3000, 90, 300, 160)]);
    await addEntry(big, localDay(), 'lunch', 0, 1); // 500 kcal and 50 g protein left
    const user = userEvent.setup();
    renderAt('/fuel');
    await user.click(await screen.findByRole('link', { name: 'What fits?' }));

    expect(await screen.findByText('500 kcal')).toBeInTheDocument();
    const list = await screen.findByRole('region', { name: 'Suggestions' });
    expect(within(list).queryByText('Party platter')).not.toBeInTheDocument();
    const shake = within(list).getByRole('link', { name: /Protein shake, 3 × 1 serving, 480 kcal/ });
    await user.click(shake);

    const sheet = await screen.findByRole('dialog', { name: 'Protein shake' });
    expect(within(sheet).getByLabelText('Amount')).toHaveValue('3');
    expect(await db.diary.count()).toBe(1); // nothing logged until confirmed
  });

  it('says so kindly when the target is already reached', async () => {
    await db.foods.put(food('shake', 'Protein shake', 160, 30, 6, 2));
    await addEntry(food('big', 'Big dinner', 2500, 170, 265, 75), localDay(), 'dinner', 0, 1);
    renderAt('/fuel/fits');
    expect(await screen.findByText(/past today's calorie target/)).toBeInTheDocument();
    expect(screen.getByText(/one day doesn't decide progress/)).toBeInTheDocument();
  });
});

describe('home readiness card', () => {
  it('offers a quick check-in when there is none today', async () => {
    renderAt('/home');
    expect(await screen.findByRole('link', { name: '30-second check-in' })).toHaveAttribute('href', '/progress?view=recover');
  });

  it("shows today's estimate after a check-in", async () => {
    await saveCheckIn({ day: localDay(), sleepHours: 8, sleepQuality: 4, soreness: 2, energy: 4, stress: 2 });
    renderAt('/home');
    const card = await screen.findByRole('region', { name: 'Readiness' });
    expect(await within(card).findByText(/Ready|Moderate|Low/)).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: /Estimate/ })).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Edit check-in' })).toBeInTheDocument();
  });
});

describe('vitamins and minerals', () => {
  it('shows the day against reference intakes with data coverage', async () => {
    const orange: Food = { id: 'usda-9', name: 'Orange', source: 'usda', baseUnit: 'g', baseAmount: 100, updatedAt: 0, nutrients: { kcal: 47, proteinG: 0.9, carbsG: 11.8, fatG: 0.1, vitCMg: 53.2, potassiumMg: 181 }, servings: [{ label: 'g', amount: 1 }] };
    await addEntry(orange, localDay(), 'snacks', 0, 200);
    await addEntry(food('bar', 'Bar', 200, 10, 20, 8), localDay(), 'snacks', 0, 1);
    const user = userEvent.setup();
    renderAt('/fuel');
    const card = await screen.findByRole('region', { name: 'Vitamins and minerals' });
    expect(await within(card).findByText(/1 of 12 at the reference amount · vitamin and mineral data for 1 of 2 foods/)).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Show' }));
    expect(within(card).getByText("106 / 90 mg · 118%")).toBeInTheDocument();
    expect(within(card).getAllByText('no data').length).toBe(11); // 10 micros + sodium
    expect(within(card).getByRole('button', { name: /Estimate/ })).toBeInTheDocument();
  });
});
