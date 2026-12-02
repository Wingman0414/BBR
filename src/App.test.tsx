import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App';
import { deleteAllData, saveProfile } from './data/repo';
import { db } from './data/db';
import { defaultProfile } from './screens/Onboarding';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  await deleteAllData();
});

describe('first run', () => {
  it('sends a new user to the welcome screen with the approved logo', async () => {
    renderAt('/home');
    expect(await screen.findByRole('img', { name: /Built Beyond Reps/ })).toHaveAttribute('src', '/bbr-logo.png');
    expect(screen.getByRole('link', { name: 'Set up BBR' })).toBeInTheDocument();
  });

  it('completes setup and shows confirmed targets on Home', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    renderAt('/onboarding');

    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/Enter a year between/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Birth year'), '1996');
    await user.type(screen.getByLabelText('Height'), '180');
    await user.type(screen.getByLabelText('Current weight'), '85');
    await user.click(screen.getByRole('radio', { name: 'Male' }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByRole('heading', { name: 'Goal' })).toBeInTheDocument();
    // Goals are multi-select: maintain is replaced, and two goals can be combined.
    await user.click(screen.getByRole('checkbox', { name: /Lose fat/ }));
    await user.click(screen.getByRole('checkbox', { name: /Performance/ }));
    expect(screen.getByRole('checkbox', { name: /Lose fat/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Performance/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Maintain/ })).not.toBeChecked();
    // Only safe paces are offered.
    expect(screen.queryByRole('radio', { name: /1.5% a week/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /0.5% a week/ }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Continue' }));

    expect(await screen.findByRole('heading', { name: 'Targets' })).toBeInTheDocument();
    const how = screen.getByRole('button', { name: /Estimate · how\?/ });
    await user.click(how);
    expect(screen.getByText(/Mifflin-St Jeor/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm targets' }));

    expect(await screen.findByRole('heading', { name: 'Today' }, { timeout: 4000 })).toBeInTheDocument();
    expect(await screen.findByText(/kcal left of/)).toBeInTheDocument(); // Home shows today's remaining calories
    const profile = await db.profile.get('me');
    expect(profile?.onboardingComplete).toBe(true);
    expect(profile?.goals).toEqual(['lose', 'performance']);
    expect(profile?.goal).toBe('lose');
    const gap = profile!.targets!.trainingDay.kcal - profile!.targets!.restDay.kcal;
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThanOrEqual(110);
    expect(await db.weight.count()).toBe(1);
  });
});

describe('returning user', () => {
  beforeEach(async () => {
    await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: { trainingDay: { kcal: 2520, proteinG: 170, carbsG: 300, fatG: 70, fiberG: 35 }, restDay: { kcal: 2170, proteinG: 170, carbsG: 213, fatG: 60, fiberG: 30 }, waterMl: 3000 } });
  });

  it('shows four sections and logs water from Home', async () => {
    const user = userEvent.setup();
    renderAt('/home');
    expect(await screen.findByText('2,170')).toBeInTheDocument(); // rest day: no workout logged
    const nav = screen.getAllByRole('navigation', { name: 'Sections' });
    expect(nav.length).toBeGreaterThan(0);
    for (const label of ['Home', 'Train', 'Fuel', 'Progress']) {
      expect(screen.getAllByRole('link', { name: label }).length).toBeGreaterThan(0);
    }
    expect(screen.queryByRole('link', { name: 'Coach' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add 250 ml of water/ }));
    await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Water today' })).toHaveAttribute('aria-valuenow', '250'));
  });

  it('logs water in fluid ounces when units are imperial', async () => {
    const user = userEvent.setup();
    await saveProfile({ ...defaultProfile(), units: 'imperial', onboardingComplete: true, targets: null });
    renderAt('/home');
    await user.click(await screen.findByRole('button', { name: /Add 8 fl oz of water/ }));
    await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Water today' })).toHaveAttribute('aria-valuenow', '237'));
    expect(screen.getByRole('region', { name: 'Water' })).toHaveTextContent(/^Water8 fl oz of/);
    expect(screen.queryByText(/\bml\b/)).not.toBeInTheDocument();
  });

  it('sets a one-gallon water goal and logs water in the food diary', async () => {
    const user = userEvent.setup();
    await saveProfile({ ...defaultProfile(), units: 'imperial', onboardingComplete: true, targets: null });
    renderAt('/settings/goals');
    await user.click(await screen.findByRole('button', { name: '1 gallon (128 fl oz)' }));
    expect(await screen.findByText('Water goal set to 128 fl oz.')).toBeInTheDocument();
    expect((await db.profile.get('me'))?.waterGoalMl).toBe(3785);
    await user.type(screen.getByLabelText('Water goal in fl oz'), '300');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('6 litres');
    expect((await db.profile.get('me'))?.waterGoalMl).toBe(3785);
  });

  it('shows water in the diary and can add and remove it', async () => {
    const user = userEvent.setup();
    await saveProfile({ ...defaultProfile(), units: 'imperial', waterGoalMl: 3785, onboardingComplete: true, targets: null });
    renderAt('/fuel');
    const card = await screen.findByRole('region', { name: 'Water' });
    await waitFor(() => expect(card).toHaveTextContent('of 128 fl oz'));
    expect(screen.getByRole('button', { name: 'Nothing to remove' })).toBeDisabled();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Drink size' }), '16 fl oz');
    await user.click(screen.getByRole('button', { name: 'Add 16 fl oz of water' }));
    await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Water this day' })).toHaveAttribute('aria-valuenow', '473'));
    await user.click(await screen.findByRole('button', { name: 'Remove 16 fl oz of water' }));
    await waitFor(async () => expect(await db.water.count()).toBe(0));
  });

  it('logs a weight from the quick log sheet and validates input', async () => {
    const user = userEvent.setup();
    renderAt('/progress');
    await user.click(await screen.findByRole('button', { name: /Log/ }));
    await user.click(await screen.findByRole('button', { name: 'Body weight' }));
    await user.type(screen.getByLabelText('Weight today'), '5');
    await user.click(screen.getByRole('button', { name: 'Save weight' }));
    expect(await screen.findByText(/Enter a weight between 25 and 350 kg/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Weight today'));
    await user.type(screen.getByLabelText('Weight today'), '82.4');
    await user.click(screen.getByRole('button', { name: 'Save weight' }));
    expect(await screen.findByText('Weight saved.')).toBeInTheDocument();
    await waitFor(async () => expect(await db.weight.count()).toBe(1));
  });

  it('shows a not found page for unknown addresses', async () => {
    renderAt('/nope');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('settings menu', () => {
  it('groups settings into pages and opens notifications from the menu', async () => {
    const user = userEvent.setup();
    await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
    renderAt('/settings');
    for (const g of ['Account', 'Preferences', 'Your data', 'About']) expect(await screen.findByRole('heading', { name: g })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Reminders, rest alarm/ }));
    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: '← Settings' }));
    expect(await screen.findByRole('heading', { name: 'Preferences' })).toBeInTheDocument();
  });

  it('switches the color scheme and keeps it', async () => {
    const user = userEvent.setup();
    await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
    renderAt('/settings/display');
    expect(await screen.findByRole('radio', { name: 'Electric Teal' })).toBeChecked();
    expect(document.documentElement.dataset.accent).toBeUndefined();
    await user.click(screen.getByRole('radio', { name: 'Ember Orange' }));
    await waitFor(() => expect(document.documentElement.dataset.accent).toBe('ember'));
    expect((await db.settings.get('me'))?.accent).toBe('ember');
    await user.click(screen.getByRole('radio', { name: 'Electric Teal' }));
    await waitFor(() => expect(document.documentElement.dataset.accent).toBeUndefined());
  });

  it('sends Me to the profile page, not settings', async () => {
    await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
    renderAt('/home');
    expect(await screen.findByRole('link', { name: 'My profile' })).toHaveAttribute('href', '/me');
  });

  it('opens settings from the gear in the top bar', async () => {
    const user = userEvent.setup();
    await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
    renderAt('/home');
    const gear = await screen.findByRole('link', { name: 'Settings' });
    expect(gear.closest('header')).not.toBeNull();
    await user.click(gear);
    expect(await screen.findByRole('heading', { name: 'Preferences' })).toBeInTheDocument();
  });
});

describe('delete all data', () => {
  beforeEach(async () => {
    await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
  });

  it('requires typing DELETE before deleting all data, then asks to sign in (runs last: it signs out)', async () => {
    const user = userEvent.setup();
    renderAt('/settings/data');
    await user.click(await screen.findByRole('button', { name: 'Delete all data' }));
    const confirm = screen.getByRole('button', { name: 'Delete everything' });
    expect(confirm).toBeDisabled();
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    await user.click(confirm);
    await waitFor(async () => expect(await db.profile.count()).toBe(0));
    // Signed out too: the app goes back to sign-in, because an account is required.
    await waitFor(() => expect(screen.getByText(/Sign in or create your BBR account/)).toBeInTheDocument());
  });
});
