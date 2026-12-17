import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { deleteAllData, saveProfile } from '../../data/repo';
import { saveRoutine } from '../../data/training';
import { defaultProfile } from '../Onboarding';
import { localDay } from '../../domain/dates';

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
  await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
});

async function seedPastBench(kg: number, reps: number, daysAgo: number, routineId?: number) {
  const startedAt = Date.now() - daysAgo * 86_400_000;
  await db.workouts.add({
    name: 'Push A',
    routineId,
    status: 'done',
    startedAt,
    finishedAt: startedAt + 3_600_000,
    day: localDay(new Date(startedAt)),
    notes: '',
    exercises: [{ exerciseId: 'bench-press-barbell', restSec: 120, repsMin: 8, repsMax: 10, sets: [1, 2].map(() => ({ type: 'normal' as const, weightKg: kg, reps, done: true })) }],
  });
}

describe('routines', () => {
  it('creates a routine with an exercise from the library', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    renderAt('/train/routines/new');
    await user.type(await screen.findByLabelText('Routine name'), 'Push A');
    await user.click(screen.getByRole('button', { name: 'Save routine' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Add at least one exercise.');

    await user.click(screen.getByRole('button', { name: '+ Add exercises' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add exercises' });
    await user.type(within(dialog).getByLabelText('Search exercises'), 'bench barbell');
    await user.click(within(dialog).getByRole('button', { name: /Bench press \(barbell\)/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Add 1 exercise' }));

    const card = await screen.findByRole('region', { name: 'Bench press (barbell)' });
    expect(within(card).getAllByRole('row')).toHaveLength(4); // header + 3 default sets
    await user.click(screen.getByRole('button', { name: 'Save routine' }));

    expect(await screen.findByText('Push A')).toBeInTheDocument();
    const saved = await db.routines.toArray();
    expect(saved[0]?.exercises[0]?.exerciseId).toBe('bench-press-barbell');
  });
});

describe('reordering exercises', () => {
  const two = [
    { exerciseId: 'bench-press-barbell', restSec: 120, sets: [{ type: 'normal' as const, repsMin: 8, repsMax: 10 }] },
    { exerciseId: 'squat-dumbbell', restSec: 120, sets: [{ type: 'normal' as const, repsMin: 8, repsMax: 10 }] },
  ];
  const order = () => screen.getAllByRole('region').map((r) => r.getAttribute('aria-label')).filter((n) => n === 'Bench press (barbell)' || n === 'Squat (dumbbell)');

  it('reorders routine exercises from the grip, with no move up or down in the menu', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    const id = await saveRoutine({ name: 'Legs', notes: '', exercises: two });
    renderAt(`/train/routines/${id}`);
    const grip = await screen.findByRole('button', { name: /^Reorder Squat \(dumbbell\)/ });
    grip.focus();
    await user.keyboard('{ArrowUp}');
    expect(order()).toEqual(['Squat (dumbbell)', 'Bench press (barbell)']);
    await waitFor(() => expect(screen.getByRole('button', { name: /^Reorder Squat \(dumbbell\)/ })).toHaveFocus());

    await user.click(screen.getByRole('button', { name: 'Options for Squat (dumbbell)' }));
    expect(screen.queryByRole('button', { name: 'Move up' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move down' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));

    await user.click(screen.getByRole('button', { name: 'Save routine' }));
    await waitFor(async () => expect((await db.routines.get(id))?.exercises.map((x) => x.exerciseId)).toEqual(['squat-dumbbell', 'bench-press-barbell']));
  });

  it('reorders exercises in a live workout and saves the new order', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    await saveRoutine({ name: 'Legs', notes: '', exercises: two });
    renderAt('/train');
    await user.click((await screen.findAllByRole('button', { name: 'Start Legs' }))[0]!);
    const grip = await screen.findByRole('button', { name: /^Reorder Bench press \(barbell\)/ });
    grip.focus();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(order()).toEqual(['Squat (dumbbell)', 'Bench press (barbell)']));
    const active = await db.workouts.where('status').equals('active').first();
    expect(active?.exercises.map((x) => x.exerciseId)).toEqual(['squat-dumbbell', 'bench-press-barbell']);
  });
});

describe('routine swap', () => {
  it('swaps an exercise in a routine, keeping its sets', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    const id = await saveRoutine({ name: 'Push A', notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 90, sets: [1, 2].map(() => ({ type: 'normal' as const, repsMin: 6, repsMax: 8 })) }] });
    renderAt(`/train/routines/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Swap Bench press (barbell)' }));
    const dialog = await screen.findByRole('dialog', { name: 'Swap Bench press (barbell)' });
    await user.type(within(dialog).getByLabelText('Search exercises'), 'bench press dumbbell');
    await user.click(within(dialog).getByRole('button', { name: /^Bench press \(dumbbell\)/ }));
    expect(await screen.findByRole('region', { name: 'Bench press (dumbbell)' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save routine' }));
    await waitFor(async () => expect((await db.routines.get(id))?.exercises[0]).toMatchObject({ exerciseId: 'bench-press-dumbbell', restSec: 90, sets: [{ repsMin: 6, repsMax: 8 }, { repsMin: 6, repsMax: 8 }] }));
  });
});

describe('workout logger', () => {
  it('logs a routine workout, runs the rest timer, and saves only ticked sets', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    await saveRoutine({ name: 'Push A', notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 90, sets: [1, 2].map(() => ({ type: 'normal' as const, repsMin: 8, repsMax: 10 })) }] });
    renderAt('/train');
    await user.click((await screen.findAllByRole('button', { name: 'Start Push A' }))[0]!);

    const weight = await screen.findByLabelText('Bench press (barbell) set 1 weight in kg');
    await user.type(weight, '60');
    expect(screen.getByLabelText('Bench press (barbell) set 1 reps')).toHaveValue('10');
    await user.click(screen.getByRole('button', { name: 'Mark Bench press (barbell) set 1 done' }));

    const timer = await screen.findByRole('timer', { name: 'Rest timer' });
    expect(within(timer).getByText(/1:(29|30)/)).toBeInTheDocument();
    await user.click(within(timer).getByRole('button', { name: '15 seconds more rest' }));
    expect(await within(timer).findByText(/1:(44|45)/)).toBeInTheDocument();
    await user.click(within(timer).getByRole('button', { name: 'Skip' }));
    await waitFor(() => expect(screen.queryByRole('timer')).not.toBeInTheDocument());

    // Reloading keeps logged values (everything is saved as you go).
    const active = await db.workouts.where('status').equals('active').first();
    expect(active?.exercises[0]?.sets[0]).toMatchObject({ weightKg: 60, reps: 10, done: true });

    await user.click(screen.getByRole('button', { name: 'Finish' }));
    const confirm = await screen.findByRole('dialog', { name: 'Finish workout?' });
    expect(confirm).toHaveTextContent("1 set is not ticked and won't be saved.");
    await user.click(within(confirm).getByRole('button', { name: 'Finish and save' }));

    expect(await screen.findByText('Workout saved')).toBeInTheDocument();
    expect(screen.getByText('600 kg')).toBeInTheDocument(); // 60 kg × 10
    const done = await db.workouts.toArray();
    expect(done[0]?.status).toBe('done');
    expect(done[0]?.exercises[0]?.sets).toHaveLength(1);
  });

  it('pre-fills from the last session and shows a record and a suggestion on finish', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const routineId = await saveRoutine({ name: 'Push A', notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 120, sets: [1, 2].map(() => ({ type: 'normal' as const, repsMin: 8, repsMax: 10 })) }] });
    await seedPastBench(60, 8, 3, routineId);
    renderAt('/train');
    await user.click((await screen.findAllByRole('button', { name: 'Start Push A' }))[0]!);

    expect(await screen.findByLabelText('Bench press (barbell) set 1 weight in kg')).toHaveValue('60');
    expect(screen.getAllByText('60 kg × 8')).toHaveLength(2);
    for (const n of [1, 2]) {
      const reps = screen.getByLabelText(`Bench press (barbell) set ${n} reps`);
      await user.clear(reps);
      await user.type(reps, '10');
      await user.click(screen.getByRole('button', { name: `Mark Bench press (barbell) set ${n} done` }));
      // Wait for the tick to be saved before moving on; Finish reads the saved state.
      expect(await screen.findByRole('button', { name: `Mark Bench press (barbell) set ${n} not done` })).toHaveAttribute('aria-pressed', 'true');
    }
    await user.click(screen.getByRole('button', { name: 'Finish' }));

    expect(await screen.findByText('Personal records')).toBeInTheDocument();
    expect(screen.getByText(/Most reps: 10 reps \(was 8\)/)).toBeInTheDocument();
    expect(screen.queryByText(/1RM/)).not.toBeInTheDocument();
    expect(screen.getByText('60 kg → 62.5 kg')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Use in Push A' }));
    expect(await screen.findByText('Added to Push A')).toBeInTheDocument();
    const routine = await db.routines.get(routineId);
    expect(routine?.exercises[0]?.sets.every((s) => s.weightKg === 62.5)).toBe(true);
  });

  it('suggests the next weight from last session and applies it only when tapped', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const routineId = await saveRoutine({ name: 'Push A', notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 120, sets: [1, 2].map(() => ({ type: 'normal' as const, repsMin: 8, repsMax: 10 })) }] });
    await seedPastBench(100, 10, 3, routineId);
    renderAt('/train');
    await user.click((await screen.findAllByRole('button', { name: 'Start Push A' }))[0]!);

    const hint = await screen.findByRole('note', { name: 'Suggestion for Bench press (barbell)' });
    expect(hint).toHaveTextContent('Last time 100 kg × 10.');
    expect(hint).toHaveTextContent('Try 102.5 kg.');
    // Nothing changes until the suggestion is used.
    expect(screen.getByLabelText('Bench press (barbell) set 1 weight in kg')).toHaveValue('100');
    await user.click(within(hint).getByRole('button', { name: 'Use 102.5 kg' }));
    expect(await within(hint).findByText('Using 102.5 kg')).toBeInTheDocument();
    // The sets update from the database a moment after the hint changes.
    await waitFor(() => { for (const n of [1, 2]) expect(screen.getByLabelText(`Bench press (barbell) set ${n} weight in kg`)).toHaveValue('102.5'); });

    await user.click(within(hint).getByRole('button', { name: 'Hide suggestion for Bench press (barbell)' }));
    expect(screen.queryByRole('note', { name: 'Suggestion for Bench press (barbell)' })).not.toBeInTheDocument();
  });

  it('suggests repeating the weight when last session fell short of the range', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const routineId = await saveRoutine({ name: 'Push A', notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 120, sets: [1, 2].map(() => ({ type: 'normal' as const, repsMin: 8, repsMax: 10 })) }] });
    await seedPastBench(100, 8, 3, routineId);
    renderAt('/train');
    await user.click((await screen.findAllByRole('button', { name: 'Start Push A' }))[0]!);
    const hint = await screen.findByRole('note', { name: 'Suggestion for Bench press (barbell)' });
    expect(hint).toHaveTextContent('Stay at 100 kg and aim for 10 reps on every working set.');
    expect(within(hint).getByText('Using 100 kg')).toBeInTheDocument();
  });

  it('shows a resume bar on other screens and can discard', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    renderAt('/train');
    await user.click(await screen.findByRole('button', { name: /Start empty workout/ }));
    expect(await screen.findByText('Add your first exercise to begin.')).toBeInTheDocument();

    await user.click(screen.getAllByRole('link', { name: 'Progress' })[0]!);
    expect(await screen.findByRole('link', { name: 'Resume Workout' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Resume Workout' }));

    await user.click(await screen.findByRole('button', { name: 'Discard workout' }));
    const dialog = await screen.findByRole('dialog', { name: 'Discard this workout?' });
    await user.click(within(dialog).getByRole('button', { name: 'Discard workout' }));
    await waitFor(async () => expect(await db.workouts.count()).toBe(0));
  });

  it('suggests swaps that fit the equipment from setup', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    await saveProfile({ ...defaultProfile(), equipment: 'minimal', onboardingComplete: true, targets: null });
    await saveRoutine({ name: 'Chest', notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 120, sets: [{ type: 'normal', repsMin: 8, repsMax: 10 }] }] });
    renderAt('/train');
    await user.click((await screen.findAllByRole('button', { name: 'Start Chest' }))[0]!);
    await user.click(await screen.findByRole('button', { name: 'Options for Bench press (barbell)' }));
    await user.click(screen.getByRole('button', { name: 'Swap exercise' }));
    const dialog = await screen.findByRole('dialog', { name: 'Swap Bench press (barbell)' });
    const suggested = within(dialog).getAllByRole('list')[0]!;
    expect(within(suggested).getByText('Push-up (weighted)')).toBeInTheDocument();
    expect(within(suggested).queryByText(/dumbbell|machine/i)).not.toBeInTheDocument();
    await user.click(within(suggested).getByRole('button', { name: /^Push-up \(weighted\)/ }));
    expect(await screen.findByRole('region', { name: 'Push-up (weighted)' })).toBeInTheDocument();
  });
});

describe('quick swap and ghost mode', () => {
  it('swaps from the card button and keeps the set count', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    await saveRoutine({ name: 'Chest', notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 120, sets: [1, 2, 3].map(() => ({ type: 'normal' as const, repsMin: 8, repsMax: 10 })) }] });
    renderAt('/train');
    await user.click((await screen.findAllByRole('button', { name: 'Start Chest' }))[0]!);
    await user.click(await screen.findByRole('button', { name: 'Swap Bench press (barbell)' }));
    const dialog = await screen.findByRole('dialog', { name: 'Swap Bench press (barbell)' });
    expect(within(dialog).getByText(/Keeps your 3 sets and their types/)).toBeInTheDocument();
    expect(within(dialog).getByText('Same muscle, fits your equipment')).toBeInTheDocument();
    const suggested = within(dialog).getAllByRole('list')[0]!;
    await user.click(within(suggested).getAllByRole('button')[0]!);
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Bench press (barbell)' })).not.toBeInTheDocument());
    const w = (await db.workouts.toArray())[0]!;
    expect(w.exercises[0]!.exerciseId).not.toBe('bench-press-barbell');
    expect(w.exercises[0]!.sets).toHaveLength(3);
  });

  it('marks sets that beat last time and counts them', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const routineId = await saveRoutine({ name: 'Push A', notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 120, sets: [1, 2].map(() => ({ type: 'normal' as const, repsMin: 8, repsMax: 10 })) }] });
    await seedPastBench(60, 8, 3, routineId);
    renderAt('/train');
    await user.click((await screen.findAllByRole('button', { name: 'Start Push A' }))[0]!);
    const reps1 = await screen.findByLabelText('Bench press (barbell) set 1 reps');
    await user.clear(reps1);
    await user.type(reps1, '10');
    await user.click(screen.getByRole('button', { name: 'Mark Bench press (barbell) set 1 done' }));
    expect(await screen.findByText('▲ Beat last time on 1 of 1 set')).toBeInTheDocument();
    expect(screen.getAllByText('Beat last time')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Mark Bench press (barbell) set 2 done' }));
    expect(await screen.findByText('▲ Beat last time on 1 of 2 sets')).toBeInTheDocument();
  });
});

describe('muscle balance map', () => {
  it('shades muscles by working sets in the last 7 days, with a table', { timeout: 15000 }, async () => {
    await seedPastBench(60, 8, 2);
    renderAt('/progress?view=strength');
    const card = await screen.findByRole('region', { name: 'Muscle balance, last 7 days' });
    const table = await within(card).findByRole('table');
    expect(within(table).getByRole('row', { name: 'Chest 2' })).toBeInTheDocument();
    expect(within(table).getByRole('row', { name: 'Triceps 1' })).toBeInTheDocument();
    expect(within(card).getByText(/Not trained: .*quads/)).toBeInTheDocument();
    expect(card.querySelector('[data-muscle="chest"]')).toHaveClass('mm-l1');
    expect(card.querySelector('[data-muscle="quads"]')).toHaveClass('mm-l0');
  });
});

describe('muscles worked on Home', () => {
  it('shows today by default and switches to an earlier day', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    await seedPastBench(60, 8, 1);
    renderAt('/home');
    const card = await screen.findByRole('region', { name: 'Muscles worked' });
    expect(await within(card).findByText('Today: no workout logged.')).toBeInTheDocument();
    const yesterday = new Date(Date.now() - 86_400_000);
    const label = yesterday.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    await user.click(within(card).getByRole('button', { name: `${label}, trained` }));
    // Only the main muscle counts as sets; helpers are named apart and only faintly tinted.
    const status = within(card).getByRole('status');
    expect(status).toHaveTextContent('Yesterday: Chest 2 sets');
    expect(status).toHaveTextContent('Helped: shoulders, triceps (faint, not counted as sets)');
    expect(card.querySelector('[data-muscle="chest"]')).toHaveClass('mm-l1');
    expect(card.querySelector('[data-muscle="triceps"]')).toHaveClass('mm-help');
    expect(card.querySelector('[data-muscle="core"]')).toHaveClass('mm-l0');
  });
});

describe('exercise library', () => {
  it('adds a custom exercise and shows bests on its page', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    await seedPastBench(100, 5, 2);
    renderAt('/train/exercises');
    await user.click(await screen.findByRole('button', { name: 'New' }));
    const dialog = await screen.findByRole('dialog', { name: 'New exercise' });
    await user.type(within(dialog).getByLabelText('Name'), 'Zorbo landmine press');
    await user.click(within(dialog).getByRole('button', { name: 'Save exercise' }));
    expect(await screen.findByText('Zorbo landmine press')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search exercises'), 'bench press barbell');
    await user.click(await screen.findByRole('link', { name: /Bench press \(barbell\)/ }));
    expect(await screen.findByText('Your bests')).toBeInTheDocument();
    expect(screen.getByText('Heaviest weight').previousElementSibling).toHaveTextContent('100 kg');
    expect(screen.queryByText(/1RM/)).not.toBeInTheDocument();
  });
});

describe('lift progress chart', () => {
  it('charts best set and volume across sessions, with no estimated 1RM', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    await seedPastBench(60, 8, 20);
    await seedPastBench(70, 6, 10);
    await seedPastBench(80, 5, 2);
    renderAt('/train/exercises/bench-press-barbell');
    expect(await screen.findByRole('img', { name: /^Best set .*went from 60 kg to 80 kg/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /1RM/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/1RM/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Volume' }));
    expect(screen.getByRole('img', { name: /^Volume .*went from 960 kg to 800 kg, best 960 kg/ })).toBeInTheDocument();
  });

  it('asks for a second session before drawing a chart', { timeout: 15000 }, async () => {
    await seedPastBench(60, 8, 2);
    renderAt('/train/exercises/bench-press-barbell');
    expect(await screen.findByText('Log this exercise in two workouts to see a chart.')).toBeInTheDocument();
  });
});

describe('set rows', () => {
  it('plans reps as a range and logs cardio as distance and time', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    await saveProfile({ ...defaultProfile(), units: 'imperial', onboardingComplete: true, targets: null });
    renderAt('/train/routines/new');
    await user.type(await screen.findByLabelText('Routine name'), 'Cardio + abs');
    await user.click(screen.getByRole('button', { name: '+ Add exercises' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add exercises' });
    // The library is long, so search for each one.
    const search = within(dialog).getByLabelText('Search exercises');
    await user.type(search, 'walking');
    await user.click(within(dialog).getByRole('button', { name: /^Walking\s*cardio/ }));
    await user.clear(search);
    await user.type(search, 'push-up');
    await user.click(within(dialog).getByRole('button', { name: /^Push-up\s*chest/ }));
    await user.clear(search);
    await user.click(within(dialog).getByRole('button', { name: 'Add 2 exercises' }));

    const reps = await screen.findByLabelText('Push-up set 1 reps, a number or a range like 8-12');
    await user.clear(reps);
    await user.type(reps, '15');
    await user.click(screen.getByRole('button', { name: /Rest for Push-up/ }));
    await user.click(within(await screen.findByRole('dialog', { name: /Rest timer/ })).getByRole('button', { name: '1 min' }));
    expect(screen.getByRole('button', { name: /Rest for Push-up: 1 min/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save routine' }));
    await screen.findByText('My routines (1)');
    const [routine] = await db.routines.toArray();
    expect(routine?.exercises[1]).toMatchObject({ restSec: 60, sets: expect.arrayContaining([expect.objectContaining({ repsMin: 15, repsMax: 15 })]) });

    await user.click(screen.getByRole('button', { name: 'Start Cardio + abs' }));
    await user.type(await screen.findByLabelText('Walking set 1 distance in mi'), '0.5');
    await user.type(screen.getByLabelText('Walking set 1 time, minutes and seconds'), '10:00');
    await user.click(screen.getByRole('button', { name: 'Mark Walking set 1 done' }));
    await waitFor(async () => {
      const w = await db.workouts.where('status').equals('active').first();
      expect(w?.exercises[0]?.sets[0]).toMatchObject({ durationSec: 600, done: true });
      expect(w?.exercises[0]?.sets[0]?.distanceM).toBeCloseTo(804.672);
    });
    // Walking has no rest by default, so no timer starts.
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });
});

describe('plate calculator', () => {
  it('shows plates per side for a set and can use the closest loadable weight', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    await saveRoutine({ name: 'Push A', notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 90, sets: [{ type: 'normal' as const, repsMin: 5, repsMax: 5, weightKg: 101 }] }] });
    renderAt('/train');
    await user.click((await screen.findAllByRole('button', { name: 'Start Push A' }))[0]!);
    await user.click(await screen.findByRole('button', { name: 'Set 1, Working. Options' }));
    await user.click(await screen.findByRole('button', { name: 'Plate calculator' }));

    const dialog = await screen.findByRole('dialog', { name: 'Plate calculator' });
    expect(within(dialog).getByLabelText('Target weight in kg')).toHaveValue('101');
    expect(within(dialog).getByRole('region', { name: 'Plates to load' })).toHaveTextContent("can't be loaded exactly");
    await user.click(within(dialog).getByRole('button', { name: 'Use 100 kg' }));
    await waitFor(async () => expect((await db.workouts.where('status').equals('active').first())?.exercises[0]?.sets[0]?.weightKg).toBe(100));
  });

  it('opens from Train in pounds and remembers the bar', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    await saveProfile({ ...defaultProfile(), units: 'imperial', onboardingComplete: true, targets: null });
    renderAt('/train');
    await user.click(await screen.findByRole('button', { name: 'Plate calculator' }));
    const dialog = await screen.findByRole('dialog', { name: 'Plate calculator' });
    await user.type(within(dialog).getByLabelText('Target weight in lb'), '225');
    const result = within(dialog).getByRole('region', { name: 'Plates to load' });
    expect(result).toHaveTextContent('2 × 45');
    expect(result).toHaveTextContent('225 lb total with a 45 lb bar');
    await user.click(within(dialog).getByRole('button', { name: '35 lb' }));
    expect(result).toHaveTextContent('2 × 45, 5');
    expect(JSON.parse(localStorage.getItem('bbr.plates.v1')!).imperial.bar).toBe(35);
  });
});

describe('weekly recap', () => {
  it('shows a week of workouts, volume, records and average calories', { timeout: 15000 }, async () => {
    await seedPastBench(80, 5, 9);
    await seedPastBench(90, 5, 2);
    const day = localDay(new Date(Date.now() - 2 * 86_400_000));
    renderAt(`/recap?week=${day}`);
    const totals = await screen.findByRole('region', { name: 'Week totals' });
    await waitFor(() => expect(totals).toHaveTextContent('900 kg'));
    expect(await screen.findByText('Heaviest weight: 90 kg (was 80 kg)')).toBeInTheDocument();
  });
});

describe('workout screen layout (v0.8n)', () => {
  it('folds done sets into one line with a PR badge, logs the next set from the dock, and reopens a set to edit', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const routineId = await saveRoutine({ name: 'Push A', notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 0, sets: [1, 2].map(() => ({ type: 'normal' as const, repsMin: 8, repsMax: 10 })) }] });
    await seedPastBench(60, 8, 3, routineId);
    renderAt('/train');
    await user.click((await screen.findAllByRole('button', { name: 'Start Push A' }))[0]!);

    const summary = await screen.findByRole('region', { name: 'Workout summary' });
    expect(within(summary).getByText('PRs')).toBeInTheDocument();

    const reps1 = await screen.findByLabelText('Bench press (barbell) set 1 reps');
    await user.clear(reps1);
    await user.type(reps1, '10');
    await user.click(screen.getByRole('button', { name: 'Log next set: Bench press (barbell) set 1' }));

    const line = await screen.findByRole('button', { name: 'Change Bench press (barbell) set 1, 60 kg × 10' });
    expect(within(line).getByText('PR')).toBeInTheDocument();
    expect(screen.queryByLabelText('Bench press (barbell) set 1 reps')).not.toBeInTheDocument();
    await waitFor(() => expect(within(summary).getByText('600 kg')).toBeInTheDocument());

    await user.click(line);
    expect(await screen.findByLabelText('Bench press (barbell) set 1 reps')).toHaveValue('10');
  });
});


describe('paste a plan', () => {
  it('builds a routine from a pasted table after checking the matches', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    renderAt('/train/routines/new');
    await user.click(await screen.findByRole('button', { name: 'Paste a plan' }));
    const box = screen.getByLabelText('Plan');
    // Typing a tab moves focus, so paste the text in one go.
    await user.click(box);
    await user.paste('Monday — Chest & Back\n\nExercise\tSets\tReps\tPrimary target\nMachine Chest Press\t3\t8–12\tMiddle chest\nDumbbell Zorbo Shrug\t2\t10–15\tUpper traps\nCable Y-Raise\t2\t12–20\tLower traps');
    await user.click(screen.getByRole('button', { name: 'Read 3 exercises' }));

    expect(screen.getByRole('heading', { name: 'Check the exercises' })).toBeInTheDocument();
    expect(screen.getByLabelText('Exercise for Machine Chest Press')).toHaveValue('chest-press-machine');
    // No such move in the library: it becomes your own exercise.
    expect(screen.getByLabelText('Exercise for Dumbbell Zorbo Shrug')).toHaveValue('new');
    await user.selectOptions(screen.getByLabelText('Exercise for Cable Y-Raise'), 'skip');
    await user.click(screen.getByRole('button', { name: 'Add 2 exercises' }));

    expect(await screen.findByRole('heading', { name: 'Chest press (machine)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dumbbell Zorbo Shrug' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Y raise/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Routine name')).toHaveValue('Monday — Chest & Back');
    const custom = await db.customExercises.toArray();
    expect(custom).toMatchObject([{ name: 'Dumbbell Zorbo Shrug', primary: 'upper back', equipment: 'dumbbell', kind: 'weight' }]);

    await user.click(screen.getByRole('button', { name: 'Save routine' }));
    await waitFor(async () => expect(await db.routines.count()).toBe(1));
    const r = (await db.routines.toArray())[0]!;
    expect(r.exercises.map((e) => e.sets.length)).toEqual([3, 2]);
    expect(r.exercises[1]!.sets[0]).toMatchObject({ repsMin: 10, repsMax: 15 });
  });
});

describe('rest times', () => {
  it('keeps a rest time changed during a workout for the next session of that routine', async () => {
    const { finishWorkout, startWorkout, mutateWorkout } = await import('../../data/training');
    const id = await saveRoutine({ name: 'Push A', notes: '', exercises: [
      { exerciseId: 'bench-press-barbell', restSec: 120, sets: [{ type: 'normal', repsMin: 8, repsMax: 10 }] },
      { exerciseId: 'cable-fly', restSec: 90, sets: [{ type: 'normal', repsMin: 12, repsMax: 15 }] },
    ] });
    const w = await startWorkout((await db.routines.get(id))!);
    await mutateWorkout(w, (x) => ({ exercises: x.exercises.map((e, i) => ({ ...e, restSec: i === 0 ? 45 : e.restSec, sets: e.sets.map((s) => ({ ...s, done: i === 0, weightKg: 60, reps: 8 })) })) }));
    await finishWorkout(w);
    expect((await db.routines.get(id))!.exercises.map((e) => e.restSec)).toEqual([45, 90]);
    const next = await startWorkout((await db.routines.get(id))!);
    expect((await db.workouts.get(next))!.exercises[0]!.restSec).toBe(45);
  });
});
