import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { deleteAllData, saveProfile } from '../../data/repo';
import { saveCheckIn } from '../../data/progress';
import { defaultProfile } from '../Onboarding';
import { addDays, localDay } from '../../domain/dates';
import { ZERO } from '../../domain/nutrition';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

const targets = { trainingDay: { kcal: 2500, proteinG: 180, carbsG: 280, fatG: 70 }, restDay: { kcal: 2200, proteinG: 170, carbsG: 240, fatG: 60 } };

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), units: 'metric', onboardingComplete: true, targets: targets as never });
});

describe('Home: view a past day (HM-06)', () => {
  it('shows the workout, fuel, water, weight and check-in logged on a past day, then goes back to today', { timeout: 20000 }, async () => {
    const today = localDay();
    const day = addDays(today, -1);
    const t = Date.parse(`${day}T10:00:00`);
    await db.workouts.add({ name: 'Pull B', status: 'done', startedAt: t, finishedAt: t + 3_600_000, day, notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 90, sets: [{ type: 'normal', weightKg: 60, reps: 8, done: true }] }] });
    await db.diary.add({ day, meal: 'lunch', foodId: 'f', foodName: 'Rice', source: 'custom', quantity: 1, servingLabel: '1 cup', servingAmount: 1, nutrients: { ...ZERO, kcal: 700, proteinG: 40 }, at: 1 });
    await db.water.add({ day, ml: 750, at: 1 });
    await db.weight.add({ day, kg: 81, at: 1 });
    await saveCheckIn({ day, sleepHours: 7, sleepQuality: 4, soreness: 2, energy: 4, stress: 2 });

    const user = userEvent.setup();
    renderAt('/home');
    expect(await screen.findByText('30-second check-in')).toBeInTheDocument();
    const strip = await screen.findByRole('navigation', { name: 'This week' });
    expect(within(strip).getByRole('button', { name: /^Today, / })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Previous day' }));

    expect(await screen.findByRole('heading', { name: 'Pull B' })).toBeInTheDocument();
    expect(screen.getByText('Trained')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Diary' })).toHaveAttribute('href', `/fuel?day=${day}`);
    expect(screen.getByRole('progressbar', { name: 'Calories this day' })).toHaveAttribute('aria-valuenow', '700');
    expect(screen.getByRole('progressbar', { name: 'Water this day' })).toHaveAttribute('aria-valuenow', '750');
    expect(screen.getByText(/^81(\.0)? kg$/)).toBeInTheDocument();
    expect(await screen.findByText(/Readiness \d+ \/ 100/)).toBeInTheDocument();
    expect(screen.queryByText('30-second check-in')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Back to today' }));
    expect(await screen.findByText('30-second check-in')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back to today' })).not.toBeInTheDocument();
  });

  it('opens a day from the link and says when nothing was logged', async () => {
    const day = addDays(localDay(), -3);
    renderAt(`/home?day=${day}`);
    expect(await screen.findByText('No check-in this day.')).toBeInTheDocument();
    expect(screen.getAllByText('No workout logged').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Back to today' })).toBeInTheDocument();
  });

  it('ignores a bad day in the link', async () => {
    renderAt('/home?day=nonsense');
    expect(await screen.findByText('30-second check-in')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back to today' })).not.toBeInTheDocument();
  });
});
