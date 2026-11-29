import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { deleteAllData, saveProfile } from '../../data/repo';
import { saveRoutine } from '../../data/training';
import { defaultProfile } from '../Onboarding';
import { addDays, localDay } from '../../domain/dates';
import { WEEKDAY_NAMES, weekdayOf } from '../../domain/schedule';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

const ex = [{ exerciseId: 'bench-press-barbell', restSec: 120, sets: [{ type: 'normal' as const, repsMin: 6, repsMax: 8 }] }];
const todayIdx = weekdayOf(localDay());
const tomorrowIdx = (todayIdx + 1) % 7;

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
});

describe('weekly plan', () => {
  it('plans a routine for today and Home shows it', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    await saveRoutine({ name: 'Push A', notes: '', exercises: ex });
    await saveRoutine({ name: 'Legs', notes: '', exercises: ex });
    const view = renderAt('/train/routines');
    await user.click(await screen.findByRole('button', { name: `${WEEKDAY_NAMES[todayIdx]}: Rest. Change` }));
    await user.click(within(await screen.findByRole('dialog', { name: WEEKDAY_NAMES[todayIdx] })).getByRole('button', { name: 'Legs' }));
    await waitFor(async () => expect((await db.routines.toArray()).find((r) => r.name === 'Legs')?.days).toEqual([todayIdx]));
    view.unmount();

    renderAt('/home');
    const card = await screen.findByRole('region', { name: "Today's workout" });
    expect(within(card).getByRole('heading', { name: 'Legs' })).toBeInTheDocument();
    expect(within(card).getByText(`${WEEKDAY_NAMES[todayIdx]} plan`)).toBeInTheDocument();
    expect(within(card).getByText('Bench press (barbell)')).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Not feeling it? Swap routine' }));
    expect(within(await screen.findByRole('dialog', { name: "Swap today's routine" })).getByRole('button', { name: 'Start Push A' })).toBeInTheDocument();
  });

  it('shows a rest day on Home when today has nothing planned', { timeout: 15000 }, async () => {
    const id = await saveRoutine({ name: 'Legs', notes: '', exercises: ex });
    await db.routines.update(id, { days: [tomorrowIdx] });
    renderAt('/home');
    const card = await screen.findByRole('region', { name: 'Rest day' });
    expect(within(card).getByRole('heading', { name: 'Recover today' })).toBeInTheDocument();
    expect(within(card).getByText(/tomorrow/)).toHaveTextContent('Next up: Legs tomorrow.');
    expect(within(card).getByRole('link', { name: 'Train anyway' })).toBeInTheDocument();
  });

  it('keeps the plan when the routine is edited, and a day holds one routine', async () => {
    const a = await saveRoutine({ name: 'A', notes: '', exercises: ex });
    const b = await saveRoutine({ name: 'B', notes: '', exercises: ex });
    const { setWeekdayRoutine } = await import('../../data/training');
    await setWeekdayRoutine(0, a);
    await setWeekdayRoutine(0, b);
    await setWeekdayRoutine(3, b);
    expect((await db.routines.get(a))?.days).toEqual([]);
    expect((await db.routines.get(b))?.days).toEqual([0, 3]);
    await saveRoutine({ id: b, name: 'B2', notes: '', exercises: ex });
    expect((await db.routines.get(b))?.days).toEqual([0, 3]);
    await setWeekdayRoutine(3, null);
    expect((await db.routines.get(b))?.days).toEqual([0]);
  });

  it('uses the training-day target for a planned day in Fuel and shows it on the calendar', { timeout: 15000 }, async () => {
    await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: { trainingDay: { kcal: 2600, proteinG: 170, carbsG: 300, fatG: 70, fiberG: 35 }, restDay: { kcal: 2400, proteinG: 170, carbsG: 250, fatG: 70, fiberG: 30 }, waterMl: 3000 } });
    const id = await saveRoutine({ name: 'Legs', notes: '', exercises: ex });
    await db.routines.update(id, { days: [tomorrowIdx] });
    const view = renderAt(`/fuel?day=${addDays(localDay(), 1)}`);
    expect(await screen.findByText(/Training day because Legs is in your weekly plan/)).toBeInTheDocument();
    view.unmount();
    renderAt(`/calendar?day=${addDays(localDay(), 1)}`);
    expect(await screen.findByText('Legs')).toBeInTheDocument();
    expect(screen.getByText('Training day')).toBeInTheDocument();
  });

  it('lets Fuel ignore the plan when switched off', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: { trainingDay: { kcal: 2600, proteinG: 170, carbsG: 300, fatG: 70, fiberG: 35 }, restDay: { kcal: 2400, proteinG: 170, carbsG: 250, fatG: 70, fiberG: 30 }, waterMl: 3000 } });
    const id = await saveRoutine({ name: 'Legs', notes: '', exercises: ex });
    await db.routines.update(id, { days: [todayIdx] });
    const view = renderAt('/train/routines');
    const sw = await screen.findByRole('switch', { name: 'Match Fuel targets to the plan' });
    expect(sw).toBeChecked();
    await user.click(sw);
    await waitFor(async () => expect((await db.profile.get('me'))?.fuelFollowsPlan).toBe(false));
    view.unmount();
    renderAt('/fuel');
    expect(await screen.findByText(/Rest day because no workout is logged or planned/)).toBeInTheDocument();
  });
});
