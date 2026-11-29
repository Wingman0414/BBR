import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { db } from '../../data/db';
import { deleteAllData } from '../../data/repo';
import { HevyImport } from './HevyImport';

const CSV = `title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_lbs,reps,distance_miles,duration_seconds,rpe
Push,"15 Jul 2026, 09:52","15 Jul 2026, 11:00",,Bench Press (Barbell),,,0,normal,185,5,,,
Push,"15 Jul 2026, 09:52","15 Jul 2026, 11:00",,Zorbo Twist (Machine),,,0,normal,50,10,,,
Pull,"17 Jul 2026, 09:00","17 Jul 2026, 10:00",,Pull Up,,,0,normal,,8,,,
`;
const file = () => new File([CSV], 'workouts.csv', { type: 'text/csv' });

beforeEach(async () => {
  await deleteAllData();
});

describe('Hevy import', () => {
  it('previews, lets you match exercises, imports, skips repeats, and can be undone', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><HevyImport /></MemoryRouter>);
    await user.upload(screen.getByLabelText('Hevy CSV file'), file());

    expect(await screen.findByText('2 workouts')).toBeInTheDocument();
    expect(screen.getByText(/1 exercise needs a match/)).toBeInTheDocument();
    const zorbo = screen.getByLabelText('BBR exercise for Zorbo Twist (Machine)');
    expect(zorbo).toHaveValue('__create__');
    await user.click(screen.getByRole('button', { name: 'Import 2 workouts' }));

    expect(await screen.findByText(/Imported 2 workouts and created 1 custom exercise/)).toBeInTheDocument();
    const ws = await db.workouts.orderBy('startedAt').toArray();
    expect(ws.map((w) => w.name)).toEqual(['Push', 'Pull']);
    expect(ws[0]!.exercises[0]).toMatchObject({ exerciseId: 'bench-press-barbell' });
    expect(ws[0]!.exercises[0]!.sets[0]).toMatchObject({ weightKg: 83.91, reps: 5, done: true });
    expect(ws[0]!.status).toBe('done');
    expect(ws[1]!.exercises[0]!.exerciseId).toBe('pull-up');
    expect((await db.customExercises.toArray()).map((x) => x.name)).toEqual(['Zorbo Twist (Machine)']);

    // The same file again: everything is already there.
    await user.upload(screen.getByLabelText('Hevy CSV file'), file());
    expect(await screen.findByText(/2 already in BBR will be skipped/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nothing new to import' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    const undo = await screen.findByRole('button', { name: 'Undo import' });
    await user.click(undo);
    await user.click(screen.getByRole('button', { name: 'Remove 2 workouts?' }));
    expect(await screen.findByText('Removed 2 imported workouts.')).toBeInTheDocument();
    expect(await db.workouts.count()).toBe(0);
  });

  it('explains when the file is not a Hevy export', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><HevyImport /></MemoryRouter>);
    await user.upload(screen.getByLabelText('Hevy CSV file'), new File(['a,b\n1,2\n'], 'x.csv', { type: 'text/csv' }));
    expect(await screen.findByText(/no workouts BBR can read/)).toBeInTheDocument();
    expect(within(document.body).queryByRole('button', { name: /Import/ })).not.toBeInTheDocument();
  });
});
