import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { deleteAllData, saveProfile } from '../../data/repo';
import { defaultProfile } from '../Onboarding';
import { addDays, localDay } from '../../domain/dates';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), units: 'metric', onboardingComplete: true, targets: null });
  for (let i = 0; i < 3; i++) {
    const day = addDays(localDay(), -i * 2);
    await db.workouts.add({ name: 'Push', status: 'done', startedAt: Date.parse(`${day}T10:00:00`), finishedAt: Date.parse(`${day}T11:00:00`), day, notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 90, sets: [{ type: 'normal', weightKg: 100, reps: 5, done: true }] }] });
  }
});

describe('milestones screen', () => {
  it('shows reached and next milestones, and the Home card', async () => {
    renderAt('/milestones');
    const reached = await screen.findByRole('region', { name: 'Reached' });
    expect(within(reached).getByText('First workout')).toBeInTheDocument();
    const next = screen.getByRole('region', { name: 'Up next' });
    expect(within(next).getByText('3 / 10')).toBeInTheDocument();

    renderAt('/home');
    const card = await screen.findByRole('region', { name: 'Milestones' });
    expect(await within(card).findByText('First workout')).toBeInTheDocument();
    expect(within(card).getByText('New')).toBeInTheDocument();
  });
});
