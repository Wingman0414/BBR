import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { db } from '../../data/db';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

// Start signed out: a BBR account is required before anything else.
localStorage.removeItem('bbr-auth');

const upserted: unknown[] = [];
const profiles: Record<string, unknown>[] = [];
const auth = {
  signInWithPassword: vi.fn(async ({ password }: { email: string; password: string }) =>
    password === 'right-password-1' ? { data: { user: { id: 'u1', email: 'me@test.invalid' } }, error: null } : { data: { user: null }, error: { message: 'Invalid login credentials' } }),
  signUp: vi.fn(async () => ({ data: { user: { id: 'u1', identities: [{}] }, session: null }, error: null })),
  signOut: vi.fn(async () => ({ error: null })),
};
const rpc = vi.fn(async (fn: string, args?: { q: string }) => {
  if (fn === 'search_profiles') return { data: args!.q.startsWith('be') ? [{ user_id: 'u2', username: 'bea_runs', display_name: 'Bea Strong', bio: 'Runner' }] : [], error: null };
  return { data: null, error: null };
});
const from = vi.fn(() => ({
  select: () => ({
    eq: (_col: string, val: string) => ({
      maybeSingle: async () => ({ data: profiles.find((p) => p.user_id === val || p.username === val) ?? (val === 'bea_runs' ? { user_id: 'u2', username: 'bea_runs', display_name: 'Bea Strong', bio: 'Runner' } : null), error: null }),
    }),
  }),
  update: (changes: Record<string, unknown>) => ({
    eq: () => ({
      select: async () => {
        if ('user_id' in changes) return { data: null, error: { message: 'permission denied for table profiles' } };
        profiles.forEach((p) => Object.assign(p, changes));
        return { data: profiles.map((p) => ({ user_id: p.user_id })), error: null };
      },
    }),
  }),
  insert: async (row: Record<string, unknown>) => {
    profiles.splice(0, profiles.length, row);
    return { error: null };
  },
}));
vi.mock('../../sync/supabase', () => ({
  supabase: () => ({ auth, rpc, from }),
  supabaseRemote: (userId: string) => ({
    userId,
    fetchSince: async () => [],
    upsert: async (rows: unknown[]) => { upserted.push(...rows); },
    deleteAll: async () => {},
  }),
}));

const { App } = await import('../../App');
const { deleteAllData, saveProfile } = await import('../../data/repo');
const { defaultProfile } = await import('../Onboarding');

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
  upserted.length = 0;
});

describe('account required', () => {
  it('needs an account first, checks 18+ and terms, signs in, sets up a profile, searches and deletes the account', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/home']}><App /></MemoryRouter>);

    // Signed out: every page leads to sign-in, and there is no skip.
    expect(await screen.findByText(/Sign in or create your BBR account/)).toBeInTheDocument();
    expect(screen.queryByText(/skip/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Create account' }));
    // The terms can be read before signing in.
    await user.click(screen.getByRole('link', { name: /Read the terms/ }));
    expect(await screen.findByRole('heading', { name: 'BBR terms and privacy' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: '← Back' }));
    await user.click(await screen.findByRole('button', { name: 'Create account' }));
    await user.type(screen.getByLabelText('Email'), 'me@test.invalid');
    await user.type(screen.getByLabelText(/^Password/), 'long-enough-1');
    const create = () => screen.getAllByRole('button', { name: 'Create account' }).at(-1)!;
    expect(create()).toBeDisabled();
    await user.click(screen.getByLabelText('I am 18 or older'));
    expect(create()).toBeDisabled();
    await user.click(screen.getByLabelText(/I agree to the BBR terms/));
    expect(create()).toBeEnabled();
    await user.click(create());
    expect(await screen.findByText(/emailed a confirmation link/)).toBeInTheDocument();
    expect(auth.signUp).toHaveBeenCalledWith(expect.objectContaining({ options: expect.objectContaining({ data: { age_confirmed: 'true', terms_version: '2026-11-28' } }) }));

    await user.clear(screen.getByLabelText(/^Password/));
    await user.type(screen.getByLabelText(/^Password/), 'wrong');
    await user.click(screen.getAllByRole('button', { name: 'Sign in' }).at(-1)!);
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is wrong.');

    await user.clear(screen.getByLabelText(/^Password/));
    await user.type(screen.getByLabelText(/^Password/), 'right-password-1');
    await user.click(screen.getAllByRole('button', { name: 'Sign in' }).at(-1)!);
    expect(await screen.findByRole('link', { name: 'My profile' })).toBeInTheDocument();
    await waitFor(() => expect(upserted.length).toBeGreaterThan(0));
    expect(upserted.some((r) => (r as { tbl: string }).tbl === 'profile')).toBe(true);
    expect((await db.syncMeta.get('me'))?.userId).toBe('u1');

    // Me with no profile yet offers to make one.
    await user.click(screen.getByRole('link', { name: 'My profile' }));
    await user.click(await screen.findByRole('link', { name: 'Set up profile' }));
    await user.type(await screen.findByLabelText('Username'), 'Me Bad');
    await user.type(screen.getByLabelText('Display name'), 'Me');
    expect(screen.getByRole('button', { name: 'Create profile' })).toBeDisabled();
    await user.clear(screen.getByLabelText('Username'));
    await user.type(screen.getByLabelText('Username'), '@Me_Lifts');
    await user.click(screen.getByRole('button', { name: 'Create profile' }));
    expect(await screen.findByText('Profile saved.')).toBeInTheDocument();
    expect(profiles[0]).toMatchObject({ user_id: 'u1', username: 'me_lifts', display_name: 'Me', discoverable: true });

    // Find people.
    await user.click(screen.getByRole('link', { name: 'Find people' }));
    await user.type(await screen.findByLabelText('Search BBR members'), 'bea');
    await user.click(await screen.findByRole('link', { name: /Bea Strong/ }));
    expect(await screen.findByRole('heading', { name: 'Bea Strong' })).toBeInTheDocument();
    expect(screen.getByText('Runner')).toBeInTheDocument();

    // Delete account: Me → Settings → Account and sync. Needs DELETE typed, then clears the device and returns to sign-in.
    await user.click(screen.getByRole('link', { name: 'My profile' }));
    await user.click(await screen.findByRole('link', { name: 'Settings' }));
    await user.click(await screen.findByRole('link', { name: /Account and sync/ }));
    expect(await screen.findByText(/Signed in as/)).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Delete account…' }));
    const del = screen.getByRole('button', { name: 'Delete account' });
    expect(del).toBeDisabled();
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    await user.click(del);
    expect(await screen.findByText(/Sign in or create your BBR account/)).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('delete_my_account');
    await waitFor(async () => expect(await db.profile.count()).toBe(0));
    expect(await db.syncMeta.count()).toBe(0);
  });

  it('signs out from the settings menu and returns to sign-in', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/home']}><App /></MemoryRouter>);
    expect(await screen.findByText(/Sign in or create your BBR account/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Email'), 'me@test.invalid');
    await user.type(screen.getByLabelText(/^Password/), 'right-password-1');
    await user.click(screen.getAllByRole('button', { name: 'Sign in' }).at(-1)!);
    await user.click(await screen.findByRole('link', { name: 'My profile' }));
    await user.click(await screen.findByRole('link', { name: 'Settings' }));
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    const sheet = await screen.findByRole('dialog', { name: 'Sign out?' });
    await user.click(within(sheet).getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText(/Sign in or create your BBR account/)).toBeInTheDocument();
    expect(auth.signOut).toHaveBeenCalled();
  });
});
