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

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), units: 'metric', onboardingComplete: true, targets: null });
});

describe('body', () => {
  it('draws the weight chart from weigh-ins', async () => {
    const today = localDay();
    for (let i = 20; i >= 0; i--) await db.weight.add({ day: addDays(today, -i), kg: 90 - i * 0.1 * -1 - 2 + (i % 2) * 0.4, at: i });
    renderAt('/progress');
    const chart = await screen.findByRole('img', { name: /Weight from .* 7-day average went from/ });
    expect(chart.querySelectorAll('circle.chart-dot')).toHaveLength(21);
    expect(chart.querySelector('path.chart-line')).not.toBeNull();
    expect(screen.getByText('Daily weigh-in')).toBeInTheDocument();
  });

  it('adds measurements, rejects typos, and shows the change', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    const today = localDay();
    await db.measurements.add({ day: addDays(today, -30), site: 'waist', cm: 90, at: 1 });
    renderAt('/progress');
    await user.click(await screen.findByRole('button', { name: '+ Add' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add measurements' });
    await user.type(within(sheet).getByLabelText('Waist in cm'), '870');
    await user.click(within(sheet).getByRole('button', { name: 'Save measurements' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('Waist looks off');
    await user.clear(within(sheet).getByLabelText('Waist in cm'));
    await user.type(within(sheet).getByLabelText('Waist in cm'), '87.5');
    await user.click(within(sheet).getByRole('button', { name: 'Save measurements' }));
    expect(await screen.findByText(/−2.5 cm in 4 weeks/)).toBeInTheDocument();
    expect(screen.getByText('87.5 cm')).toBeInTheDocument();
  });
});

describe('recover', () => {
  it('needs three answers, then shows an explained estimate and saves the check-in', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    renderAt('/progress?view=recover');
    expect(await screen.findByText(/Answer at least 3 of the questions/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Hours slept'), '8');
    await user.click(screen.getByRole('button', { name: 'Sleep quality 4' }));
    expect(screen.getByText(/2 so far/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Energy 4' }));
    await user.click(screen.getByRole('button', { name: 'Soreness 2' }));
    await user.click(screen.getByRole('button', { name: 'Stress 2' }));
    expect(screen.getByText('81')).toBeInTheDocument();
    expect(screen.getByText(/Ready/)).toBeInTheDocument();
    expect(screen.getByText('Good day to train as planned.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Estimate/ }));
    expect(screen.getByText(/not a medical assessment/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    expect(await screen.findByText("Saved today's check-in.")).toBeInTheDocument();
    await waitFor(async () => expect((await db.checkIns.get(localDay()))?.energy).toBe(4));
    expect(await screen.findByRole('button', { name: 'Update check-in' })).toBeInTheDocument();
  });
});

describe('photos', () => {
  it('keeps photos hidden until asked, and compares two', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    URL.createObjectURL ??= () => 'blob:test';
    URL.revokeObjectURL ??= () => {};
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    const today = localDay();
    await db.photos.add({ day: addDays(today, -28), pose: 'front', data: bytes, thumb: bytes, type: 'image/jpeg', w: 3, h: 4, note: '', at: 1 });
    await db.photos.add({ day: today, pose: 'front', data: bytes, thumb: bytes, type: 'image/jpeg', w: 3, h: 4, note: '', at: 2 });
    renderAt('/progress?view=photos');
    expect(await screen.findByText(/never uploaded/)).toBeInTheDocument();
    expect(screen.getByText('2 photos hidden for privacy.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Front photo/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show photos' }));
    await user.click(screen.getByRole('button', { name: 'Compare' }));
    const thumbs = screen.getAllByRole('button', { name: /Front photo/ });
    await user.click(thumbs[0]!);
    await user.click(thumbs[1]!);
    await user.click(screen.getAllByRole('button', { name: 'Compare' }).at(-1)!);
    const sheet = await screen.findByRole('dialog', { name: 'Compare photos' });
    expect(within(sheet).getByText('28 days apart.')).toBeInTheDocument();
    expect(within(sheet).getAllByRole('img')).toHaveLength(2);
  });
});
