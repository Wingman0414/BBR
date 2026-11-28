import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { deleteAllData, saveProfile } from '../../data/repo';
import { defaultProfile } from '../Onboarding';
import { db } from '../../data/db';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const upserted: unknown[] = [];
const auth = {
  signInWithPassword: vi.fn(async ({ password }: { email: string; password: string }) =>
    password === 'right-password-1' ? { data: { user: { id: 'u1', email: 'me@test.invalid' } }, error: null } : { data: { user: null }, error: { message: 'Invalid login credentials' } }),
  signUp: vi.fn(async () => ({ data: { user: { id: 'u1', identities: [{}] }, session: null }, error: null })),
  signOut: vi.fn(async () => ({ error: null })),
};
vi.mock('../../sync/supabase', () => ({
  supabase: () => ({ auth }),
  supabaseRemote: (userId: string) => ({
    userId,
    fetchSince: async () => [],
    upsert: async (rows: unknown[]) => { upserted.push(...rows); },
    deleteAll: async () => {},
  }),
}));

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
  upserted.length = 0;
});

describe('account and sync', () => {
  it('creates an account, explains the email step, signs in and backs up', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/settings']}><App /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Create account' }));
    await user.type(screen.getByLabelText('Email'), 'me@test.invalid');
    await user.type(screen.getByLabelText(/^Password/), 'short');
    expect(screen.getAllByRole('button', { name: 'Create account' }).at(-1)).toBeDisabled();
    await user.type(screen.getByLabelText(/^Password/), '-enough');
    await user.click(screen.getAllByRole('button', { name: 'Create account' }).at(-1)!);
    expect(await screen.findByText(/emailed a confirmation link/)).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^Password/));
    await user.type(screen.getByLabelText(/^Password/), 'wrong');
    await user.click(screen.getAllByRole('button', { name: 'Sign in' }).at(-1)!);
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is wrong.');

    await user.clear(screen.getByLabelText(/^Password/));
    await user.type(screen.getByLabelText(/^Password/), 'right-password-1');
    await user.click(screen.getAllByRole('button', { name: 'Sign in' }).at(-1)!);
    expect(await screen.findByText('me@test.invalid')).toBeInTheDocument();
    expect(await screen.findByText(/Last synced just now/)).toBeInTheDocument();
    expect(upserted.some((r) => (r as { tbl: string }).tbl === 'profile')).toBe(true);
    expect((await db.syncMeta.get('me'))?.userId).toBe('u1');

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('button', { name: 'Create account' })).toBeInTheDocument();
    expect(await db.syncMeta.count()).toBe(0);
    expect(await db.profile.count()).toBe(1); // data stays on the device
  });
});
