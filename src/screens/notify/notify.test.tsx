import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { fakeClient, type FakeDb } from '../../test/fakeSupabase';
import { App } from '../../App';
import { deleteAllData, saveProfile } from '../../data/repo';
import { defaultProfile } from '../Onboarding';
import { signIn } from '../../sync/controller';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const ME = 'u-me';
const BEA = 'u-bea';
const { server, auth } = vi.hoisted(() => ({
  server: { me: 'u-me', tables: {} } as FakeDb,
  auth: {
    signInWithPassword: async () => ({ data: { user: { id: 'u-me', email: 'me@test.invalid' } }, error: null }),
    signOut: async () => ({ error: null }),
  },
}));
vi.mock('../../sync/supabase', () => ({
  supabase: () => ({ auth, ...fakeClient(server) }),
  supabaseRemote: (userId: string) => ({ userId, fetchSince: async () => [], upsert: async () => {}, deleteAll: async () => {} }),
}));

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

beforeAll(async () => {
  await signIn('me@test.invalid', 'pw');
});

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), units: 'metric', onboardingComplete: true, targets: null });
  const recent = new Date(Date.now() - 5 * 60_000).toISOString();
  server.tables = {
    profiles: [
      { user_id: ME, username: 'me_lifts', display_name: 'Me Lifts', bio: '' },
      { user_id: BEA, username: 'bea_runs', display_name: 'Bea Strong', bio: '' },
    ],
    notifications: [
      { id: 'n1', recipient: ME, actor: BEA, kind: 'like', post_id: 'p1', created_at: recent, read_at: null },
      { id: 'n2', recipient: ME, actor: BEA, kind: 'follow_request', post_id: null, created_at: '2026-11-20T10:00:00Z', read_at: null },
    ],
  };
});

describe('Notifications', () => {
  it('shows the unread count, lists notifications and marks them read', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    renderAt('/home');
    const bell = await screen.findByRole('link', { name: 'Notifications, 2 unread' });
    await user.click(bell);
    expect(await screen.findByText(/liked your workout/)).toBeInTheDocument();
    expect(screen.getByText(/asked to follow you/)).toBeInTheDocument();
    expect(screen.getByText('5 min ago')).toBeInTheDocument();
    await waitFor(() => expect(server.tables.notifications!.every((n) => n.read_at !== null)).toBe(true));
    expect(screen.getByText(/asked to follow you/).closest('a')).toHaveAttribute('href', '/people');
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(await screen.findByText('No notifications yet.')).toBeInTheDocument();
  });

  it('settings explain alerts and keep the in-app rest sound switch', async () => {
    renderAt('/settings/notifications');
    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Rest alarm sound in the app/ })).toBeChecked();
    expect(screen.getByText(/live countdown on the lock screen needs the iPhone app/)).toBeInTheDocument();
  });

  it('lets you pick the rest alarm sound and remembers it', async () => {
    const user = userEvent.setup();
    renderAt('/settings/notifications');
    expect(await screen.findByRole('radio', { name: /Beeps/ })).toBeChecked();
    expect(screen.getAllByRole('radio', { name: /./ })).toHaveLength(6);
    await user.click(screen.getByRole('radio', { name: /Bell/ }));
    expect(screen.getByRole('radio', { name: /Bell/ })).toBeChecked();
    expect(localStorage.getItem('bbr-rest-tone')).toBe('bell');
    await user.click(screen.getByRole('checkbox', { name: /Rest alarm sound in the app/ }));
    expect(screen.queryByRole('radio', { name: /Bell/ })).not.toBeInTheDocument();
  });
});
