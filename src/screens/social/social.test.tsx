import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { fakeClient, type FakeDb } from '../../test/fakeSupabase';
import { App } from '../../App';
import { db } from '../../data/db';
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
  server.tables = {
    profiles: [
      { user_id: ME, username: 'me_lifts', display_name: 'Me Lifts', bio: '', discoverable: true },
      { user_id: BEA, username: 'bea_runs', display_name: 'Bea Strong', bio: 'Runner', discoverable: true },
    ],
    follows: [{ follower: BEA, followee: ME, status: 'pending', created_at: '2026-11-28T10:00:00Z' }],
    posts: [{
      id: 'p-bea', author: BEA, workout_uid: 'bw1', caption: 'Easy 5k', comments_enabled: true, created_at: '2026-11-28T09:00:00Z',
      workout: { v: 1, name: 'Morning run', startedAt: Date.parse('2026-11-28T08:00:00Z'), durationMs: 1_800_000, volumeKg: 0, workingSets: 1, exercises: [{ name: 'Run', kind: 'distance', sets: [{ type: 'normal', distanceM: 5000, durationSec: 1800 }] }], records: [] },
    }],
    likes: [],
    comments: [],
  };
});

describe('BBR Connect', () => {
  it('accepts a follow request, follows someone, sees their workout, likes and comments', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    renderAt('/feed');
    expect(await screen.findByText(/Nothing here yet/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: '1 follow request' }));

    const requests = await screen.findByRole('region', { name: 'Follow requests' });
    await user.click(within(requests).getByRole('button', { name: 'Accept' }));
    expect(await screen.findByRole('heading', { name: 'Followers · 1' })).toBeInTheDocument();
    expect(server.tables.follows![0]).toMatchObject({ follower: BEA, status: 'accepted' });

    // Bea's post stays hidden until Bea accepts my request.
    await user.type(screen.getByLabelText('Search BBR members'), 'bea');
    await user.click(await screen.findByRole('link', { name: /Bea Strong/ }));
    expect(await screen.findByText('Follows you')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Follow' }));
    expect(await screen.findByRole('button', { name: 'Requested · Cancel' })).toBeInTheDocument();
    expect(screen.queryByText('Morning run')).not.toBeInTheDocument();

    server.tables.follows!.find((f) => f.follower === ME)!.status = 'accepted';
    await user.click(screen.getByRole('link', { name: 'Feed' }));
    const post = await screen.findByRole('article', { name: 'Bea Strong: Morning run' });
    expect(within(post).getByText('Easy 5k')).toBeInTheDocument();
    expect(within(post).getByText(/best 5 km in 30:00/)).toBeInTheDocument();

    await user.click(within(post).getByRole('button', { name: 'Like · 0' }));
    expect(await within(post).findByRole('button', { name: 'Liked · 1' })).toBeInTheDocument();
    expect(server.tables.likes).toEqual([{ post_id: 'p-bea', user_id: ME }]);

    await user.click(within(post).getByRole('button', { name: 'Comments · 0' }));
    await user.type(await within(post).findByLabelText('Add a comment'), 'Nice pace!');
    await user.click(within(post).getByRole('button', { name: 'Post' }));
    expect(await within(post).findByText('Nice pace!')).toBeInTheDocument();
    expect(within(post).getByRole('button', { name: 'Comments · 1' })).toBeInTheDocument();
    // Not my post: I can delete only my own comment, and there is no Delete for the post.
    expect(within(post).getByRole('button', { name: 'Delete comment by Me Lifts' })).toBeInTheDocument();
    expect(within(post).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('shares a finished workout without private details, then deletes the post with the workout', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const id = (await db.workouts.add({
      name: 'Push A', status: 'done', startedAt: 1_000_000, finishedAt: 1_000_000 + 40 * 60_000, day: '2026-11-28', notes: 'left shoulder sore', effort: 9,
      exercises: [{ exerciseId: 'bench-press-barbell', restSec: 120, sets: [{ type: 'normal', weightKg: 80, reps: 8, done: true, rpe: 8 }] }],
    })) as number;
    const uid = (await db.workouts.get(id))!.uid!;
    renderAt(`/train/history/${id}`);

    expect(await screen.findByText(/Private. Only you can see this workout/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Share with followers' }));
    expect(await screen.findByText(/never shared/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Caption (optional)'), 'New bench PR soon');
    await user.click(screen.getByLabelText('Allow comments'));
    await user.click(screen.getByRole('button', { name: 'Share' }));
    expect(await screen.findByText(/Shared with your followers/)).toBeInTheDocument();

    const saved = server.tables.posts!.find((p) => p.workout_uid === uid)!;
    expect(saved).toMatchObject({ author: ME, caption: 'New bench PR soon', comments_enabled: false });
    expect(saved.workout).toMatchObject({ v: 1, name: 'Push A', volumeKg: 640, workingSets: 1 });
    const text = JSON.stringify(saved.workout);
    expect(text).not.toContain('shoulder');
    expect(text).not.toContain('effort');
    expect(text).not.toContain('rpe');

    await user.click(screen.getByRole('button', { name: 'Delete workout' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Also delete the shared post')).toBeChecked();
    await user.click(within(dialog).getByRole('button', { name: 'Delete workout' }));
    await waitFor(async () => expect(await db.workouts.get(id)).toBeUndefined());
    expect(server.tables.posts!.some((p) => p.workout_uid === uid)).toBe(false);
  });

  it('shares a weekly recap with calories only when switched on, and shows it in the feed', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const t = Date.parse('2026-11-24T09:00:00');
    await db.workouts.add({
      name: 'Push A', status: 'done', startedAt: t, finishedAt: t + 3_600_000, day: '2026-11-24', notes: 'left shoulder sore',
      exercises: [{ exerciseId: 'bench-press-barbell', restSec: 120, sets: [{ type: 'normal', weightKg: 80, reps: 8, done: true }] }],
    });
    await db.weight.add({ day: '2026-11-24', kg: 91.3, at: t });
    await db.diary.add({ day: '2026-11-24', meal: 'lunch', foodId: 'f1', foodName: 'Secret burrito', source: 'custom', quantity: 1, servingLabel: '1', servingAmount: 1, nutrients: { kcal: 2345, proteinG: 150, carbsG: 200, fatG: 70 }, at: t });
    renderAt('/recap?week=2026-11-23');

    expect(await screen.findByText(/Private. Only you can see this recap/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Share with followers' }));
    const sheet = await screen.findByRole('dialog', { name: 'Share with followers' });
    expect(within(sheet).getByText(/Body weight, food details, notes and check-ins are never shared/)).toBeInTheDocument();
    const kcal = within(sheet).getByLabelText(/Include my average calories/);
    expect(kcal).not.toBeChecked();
    await user.click(within(sheet).getByRole('button', { name: 'Share' }));
    expect(await screen.findByText(/Shared with your followers/)).toBeInTheDocument();

    const saved = server.tables.posts!.find((p) => p.workout_uid === 'recap-2026-11-23')!;
    expect(saved.workout).toMatchObject({ v: 2, kind: 'recap', name: 'Weekly recap 23–29 Nov', workouts: 1, volumeKg: 640, workingSets: 1 });
    const text = JSON.stringify(saved.workout);
    for (const secret of ['Kcal', 'kcal', '2345', 'burrito', '91.3', 'shoulder']) expect(text).not.toContain(secret);

    // Opting in for the update adds only the average.
    await user.click(screen.getByRole('button', { name: 'Update post' }));
    const again = await screen.findByRole('dialog', { name: 'Update shared recap' });
    await user.click(within(again).getByLabelText(/Include my average calories/));
    await user.click(within(again).getByRole('button', { name: 'Update post' }));
    await waitFor(() => expect(server.tables.posts!.find((p) => p.workout_uid === 'recap-2026-11-23')!.workout).toMatchObject({ avgKcal: 2345, foodDays: 1 }));
    const updated = JSON.stringify(server.tables.posts!.find((p) => p.workout_uid === 'recap-2026-11-23')!.workout);
    for (const secret of ['burrito', '91.3', 'shoulder', 'proteinG']) expect(updated).not.toContain(secret);

    await user.click(screen.getByRole('link', { name: 'Feed' }));
    const post = await screen.findByRole('article', { name: 'Me Lifts: Weekly recap 23–29 Nov' });
    expect(within(post).getByRole('generic', { name: 'Recap summary' })).toHaveTextContent('2,345');
  });

  it('shows training focus, featured lifts and stats on a profile, and never body data', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const today = new Date();
    const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    await db.workouts.add({
      name: 'Push A', status: 'done', startedAt: Date.now() - 3_600_000, finishedAt: Date.now(), day, notes: '',
      exercises: [{ exerciseId: 'bench-press-barbell', restSec: 120, sets: [{ type: 'normal', weightKg: 100, reps: 1, done: true }] }],
    });
    renderAt('/settings/profile');
    await user.click(await screen.findByRole('button', { name: 'Strength' }));
    await user.click(screen.getByRole('button', { name: 'Running' }));
    await user.selectOptions(screen.getByLabelText('Featured lift 1'), 'bench-press-barbell');
    // This profile was made before stats existed, so they start hidden until turned on.
    expect(screen.getByLabelText(/Show training stats/)).not.toBeChecked();
    await user.click(screen.getByLabelText(/Show training stats/));
    await user.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(await screen.findByText('Profile saved.')).toBeInTheDocument();

    const mine = server.tables.profiles!.find((p) => p.user_id === ME)!;
    expect(mine).toMatchObject({ focus: ['Strength', 'Running'], featured: [{ exercise: 'Bench press (barbell)', kind: 'weight', value: 100 }], stats: { total: 1, thisMonth: 1, weekStreak: 1 } });
    expect(Object.keys(mine).sort()).toEqual(['bio', 'discoverable', 'display_name', 'featured', 'focus', 'stats', 'user_id', 'username']);

    await user.click(screen.getByRole('link', { name: 'View my profile' }));
    const stats = await screen.findByLabelText('Training stats');
    expect(within(stats).getByText('1 wk')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Training focus')).getByText('Running')).toBeInTheDocument();
    expect(screen.getByLabelText('Featured lifts')).toHaveTextContent('100 kg heaviest');
    expect(screen.queryByRole('button', { name: 'Follow' })).not.toBeInTheDocument();

    // Hiding stats removes them from the profile.
    await user.click(screen.getByRole('link', { name: 'Edit profile' }));
    await user.click(await screen.findByLabelText(/Show training stats/));
    await user.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(await screen.findByText('Profile saved.')).toBeInTheDocument();
    expect(server.tables.profiles!.find((p) => p.user_id === ME)!.stats).toBeNull();
  });

  it('reports a post, mutes and blocks someone, and lets an admin hide the reported post', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    server.tables.follows = [{ follower: ME, followee: BEA, status: 'accepted', created_at: '2026-11-28T10:00:00Z' }];
    renderAt('/feed');
    const post = await screen.findByRole('article', { name: 'Bea Strong: Morning run' });

    await user.click(within(post).getByRole('button', { name: 'Report post by Bea Strong' }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('button', { name: 'Send report' })).toBeDisabled();
    await user.click(within(sheet).getByLabelText('Spam or ads'));
    await user.type(within(sheet).getByLabelText('Details (optional)'), 'Link to pills');
    await user.click(within(sheet).getByRole('button', { name: 'Send report' }));
    expect(await within(sheet).findByText(/sent for review/)).toBeInTheDocument();
    expect(server.tables.reports).toEqual([expect.objectContaining({ reporter: ME, target_type: 'post', target_id: 'p-bea', reason: 'spam', details: 'Link to pills' })]);
    await user.click(within(sheet).getByRole('button', { name: 'Done' }));

    // Mute: Bea's posts leave the feed but stay on her profile.
    await user.click(within(post).getByRole('link', { name: 'Bea Strong' }));
    await user.click(await screen.findByRole('button', { name: 'Mute' }));
    expect(await screen.findByRole('button', { name: 'Unmute' })).toBeInTheDocument();
    expect(server.tables.mutes).toEqual([expect.objectContaining({ muter: ME, muted: BEA })]);
    await user.click(screen.getByRole('link', { name: 'Feed' }));
    expect(await screen.findByText(/Nothing here yet/)).toBeInTheDocument();

    // Block: confirm, then she is listed under People with Unblock.
    await user.click(screen.getByRole('link', { name: 'Find people' }));
    await user.type(await screen.findByLabelText('Search BBR members'), 'bea');
    await user.click(await screen.findByRole('link', { name: /Bea Strong/ }));
    await user.click(await screen.findByRole('button', { name: 'Block' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Block' }));
    expect(await screen.findByRole('heading', { name: 'Blocked · 1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unblock Bea Strong' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Blocked · 1' })).not.toBeInTheDocument());

    // Admin review: hide the reported post.
    server.tables.admins = [{ user_id: ME }];
    server.tables.reports![0]!.target_user = BEA;
    server.tables.reports![0]!.preview = 'Morning run: Easy 5k';
    await user.click(screen.getByRole('link', { name: 'My profile' }));
    await user.click(await screen.findByRole('link', { name: 'Settings' }));
    await user.click(await screen.findByRole('link', { name: /BBR profile/ }));
    await user.click(await screen.findByRole('link', { name: 'Review reports' }));
    const card = await screen.findByRole('article', { name: 'Report on post by @bea_runs' });
    expect(within(card).getByText('Morning run: Easy 5k')).toBeInTheDocument();
    expect(within(card).getByText(/Link to pills/)).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Hide post' }));
    expect(await screen.findByText('No open reports.')).toBeInTheDocument();
    expect(server.tables.posts!.find((p) => p.id === 'p-bea')!.hidden_at).toBeTruthy();
  });
});
