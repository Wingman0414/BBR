import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

localStorage.removeItem('bbr-auth');

const auth = {
  signInWithPassword: vi.fn(async () => ({ data: { user: null }, error: { message: 'Invalid login credentials' } })),
  signUp: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
  resetPasswordForEmail: vi.fn(async () => ({ data: {}, error: null })),
  setSession: vi.fn(async ({ access_token }: { access_token: string }) =>
    access_token === 'good' ? { data: { user: { id: 'u1', email: 'me@test.invalid' } }, error: null } : { data: { user: null }, error: { message: 'Invalid Refresh Token' } }),
  updateUser: vi.fn(async () => ({ data: { user: { id: 'u1', email: 'me@test.invalid' } }, error: null })),
};
vi.mock('../sync/supabase', () => ({
  supabase: () => ({ auth, rpc: vi.fn(), from: vi.fn() }),
  supabaseRemote: (userId: string) => ({ userId, fetchSince: async () => [], upsert: async () => {}, deleteAll: async () => {} }),
}));

const { App } = await import('../App');
const { readRecoveryLink, signOut } = await import('../sync/controller');

// Stop the sync loop the reset test starts by signing in.
afterAll(async () => { await signOut(); });

describe('reading a reset link', () => {
  it('reads tokens from a recovery link and a friendly error from an expired one', () => {
    expect(readRecoveryLink('#access_token=a&refresh_token=r&expires_in=3600&type=recovery')).toEqual({ tokens: { access_token: 'a', refresh_token: 'r' } });
    expect(readRecoveryLink('#access_token=a&refresh_token=r&type=signup')).toBeNull();
    expect(readRecoveryLink('')).toBeNull();
    const err = readRecoveryLink('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
    expect(err && 'error' in err && err.error).toMatch(/expired/);
  });
});

describe('forgot password', () => {
  it('sends a reset link from the sign-in page', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/signin']}><App /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Forgot password?' }));
    expect(screen.getByRole('heading', { name: 'Reset your password' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Password/)).not.toBeInTheDocument();
    const send = screen.getByRole('button', { name: 'Send reset link' });
    expect(send).toBeDisabled();
    await user.type(screen.getByLabelText('Email'), ' me@test.invalid ');
    await user.click(send);
    await waitFor(() => expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('me@test.invalid', { redirectTo: `${location.origin}/signin` }));
    expect(await screen.findByRole('status')).toHaveTextContent(/emailed it a link to reset the password/);
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeInTheDocument();
  });

  it('shows an expired link message and lets you ask again', async () => {
    render(<MemoryRouter initialEntries={['/signin#error=access_denied&error_code=otp_expired']}><App /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent(/expired or was already used/);
    expect(screen.getByRole('button', { name: 'Send reset link' })).toBeInTheDocument();
  });
});

describe('password reset', () => {
  it('sets a new password from the emailed link and signs in', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/signin#access_token=good&refresh_token=r1&type=recovery']}><App /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Choose a new password' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Save new password' });
    await user.type(screen.getByLabelText(/New password/), 'short');
    await user.type(screen.getByLabelText('Type it again'), 'short');
    expect(save).toBeDisabled();
    await user.clear(screen.getByLabelText(/New password/));
    await user.clear(screen.getByLabelText('Type it again'));
    await user.type(screen.getByLabelText(/New password/), 'brand-new-pass-1');
    await user.type(screen.getByLabelText('Type it again'), 'brand-new-pass-2');
    expect(screen.getByText('The two passwords do not match.')).toBeInTheDocument();
    expect(save).toBeDisabled();
    await user.clear(screen.getByLabelText('Type it again'));
    await user.type(screen.getByLabelText('Type it again'), 'brand-new-pass-1');
    await user.click(save);
    await waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith({ password: 'brand-new-pass-1' }));
    expect(auth.setSession).toHaveBeenCalledWith({ access_token: 'good', refresh_token: 'r1' });
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Choose a new password' })).not.toBeInTheDocument());
  });
});
