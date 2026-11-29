import { render, screen, within } from '@testing-library/react';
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

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), units: 'metric', heightCm: 180, onboardingComplete: true, targets: null });
  // 5 weeks of weigh-ins going down 0.5 kg a week, ending at about 87.5 kg.
  for (let i = 34; i >= 0; i--) await db.weight.add({ day: addDays(localDay(), -i), kg: 90 - (0.5 / 7) * (34 - i), at: i });
});

describe('goal weight', () => {
  it('refuses an underweight goal, then sets one and shows the projection and chart line', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    renderAt('/progress');
    const card = await screen.findByRole('region', { name: 'Goal weight' });
    await user.click(within(card).getByRole('button', { name: 'Set goal weight' }));
    await user.type(within(card).getByLabelText('Goal weight in kg'), '55');
    await user.click(within(card).getByRole('button', { name: 'Save' }));
    expect(await within(card).findByRole('alert')).toHaveTextContent(/BMI of 18.5/);
    expect((await db.profile.get('me'))!.goalWeightKg).toBeUndefined();

    await user.clear(within(card).getByLabelText('Goal weight in kg'));
    await user.type(within(card).getByLabelText('Goal weight in kg'), '84');
    await user.click(within(card).getByRole('button', { name: 'Save' }));
    expect(await within(card).findByText('84 kg')).toBeInTheDocument();
    expect(within(card).getByText(/to lose/)).toBeInTheDocument();
    expect(within(card).getByText(/At your current trend \(−0\.5 kg a week\), around/)).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: /Estimate/ })).toBeInTheDocument();
    const chart = screen.getByRole('img', { name: /Weight from/ });
    expect(chart.querySelector('line.chart-goal')).not.toBeNull();
  });
});
