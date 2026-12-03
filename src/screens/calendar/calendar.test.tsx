import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { deleteAllData, saveProfile } from '../../data/repo';
import { defaultProfile } from '../Onboarding';
import { addDays, localDay } from '../../domain/dates';
import { monthLabel, monthOf, shiftMonth } from '../../domain/calendar';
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

const longDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), units: 'metric', onboardingComplete: true, targets: null });
});

describe('calendar screen', () => {
  it('marks logged days and shows what happened on a picked day', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    const today = localDay();
    // Pick a day in this month that is not today.
    const day = today.endsWith('-01') ? addDays(today, 1) : addDays(today, -1);
    const id = (await db.workouts.add({ name: 'Push A', status: 'done', startedAt: 1000, finishedAt: 1000 + 45 * 60000, day, exercises: [], notes: '' })) as number;
    await db.diary.add({ day, meal: 'lunch', foodId: 'f', foodName: 'Rice', source: 'custom', quantity: 1, servingLabel: '1 cup', servingAmount: 1, nutrients: { ...ZERO, kcal: 640, proteinG: 30 }, at: 1 });
    await db.weight.add({ day, kg: 82.4, at: 1 });

    renderAt(`/calendar?month=${monthOf(day)}`);
    expect(await screen.findByRole('heading', { name: monthLabel(monthOf(day)) })).toBeInTheDocument();
    const cell = await screen.findByRole('button', { name: `${longDate(day)}: 1 workout, food logged, 640 kcal, weigh-in` });
    expect(screen.getByText(/This month: 1 workout · food logged on 1 day · 1 weigh-in/)).toBeInTheDocument();

    await user.click(cell);
    expect(cell).toHaveAttribute('aria-pressed', 'true');
    const link = await screen.findByRole('link', { name: /Push A · 0 exercises · 45 min/ });
    expect(link).toHaveAttribute('href', `/train/history/${id}`);
    const detail = link.closest('section')!;
    expect(within(detail).getByText('640')).toBeInTheDocument();
    expect(within(detail).getByRole('link', { name: 'Open diary' })).toHaveAttribute('href', `/fuel?day=${day}`);
    expect(within(detail).getByRole('link', { name: 'Weigh-in: 82.4 kg' })).toBeInTheDocument();
    expect(within(detail).getByText('Training day')).toBeInTheDocument();
  });

  it('shows planned meals on future days and moves between months', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    const today = localDay();
    const tomorrow = addDays(today, 1);
    await db.plan.add({ day: tomorrow, meal: 'dinner', foodId: 'f', foodName: 'Chili', source: 'custom', quantity: 1, servingLabel: '1 bowl', servingAmount: 1, baseUnit: 'serving', nutrients: { ...ZERO, kcal: 600 }, at: 1 });

    renderAt(`/calendar?day=${tomorrow}`);
    expect(await screen.findByText(/1 planned item not in the diary/)).toBeInTheDocument();
    expect(screen.getByText('No food logged.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open diary' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open meal plan' })).toHaveAttribute('href', `/fuel/plan?day=${tomorrow}`);

    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(await screen.findByRole('heading', { name: monthLabel(shiftMonth(monthOf(tomorrow), 1)) })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to today' }));
    expect(await screen.findByRole('heading', { name: monthLabel(monthOf(today)) })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: new RegExp(`^Today, ${longDate(today)}`) })).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens from the Calendar link above the Home week strip', async () => {
    const user = userEvent.setup();
    renderAt('/home');
    await user.click(await screen.findByRole('link', { name: 'Open calendar' }));
    expect(await screen.findByRole('grid')).toBeInTheDocument();
  });

  it('shows the picked day in full, with the Home cards for that day', async () => {
    const day = addDays(localDay(), -2);
    await db.water.add({ day, ml: 900, at: 1 });
    renderAt(`/calendar?day=${day}`);
    const full = await screen.findByRole('region', { name: /in full$/ });
    await waitFor(() => expect(within(full).getByRole('progressbar', { name: 'Water this day' })).toHaveAttribute('aria-valuenow', '900'));
    expect(await within(full).findByText('No check-in this day.')).toBeInTheDocument();
    expect(await within(full).findByRole('link', { name: 'Diary' })).toHaveAttribute('href', `/fuel?day=${day}`);
    expect(screen.getByRole('link', { name: 'Open on Home' })).toHaveAttribute('href', `/home?day=${day}`);
  });
});
