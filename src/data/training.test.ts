import { db } from './db';
import { deleteAllData } from './repo';
import { finishWorkout, getActiveWorkout, newWorkoutExercise, saveRoutine, startWorkout, updateWorkout } from './training';

beforeEach(async () => {
  await deleteAllData();
});

describe('workouts', () => {
  it('starts from a routine, persists every change and finishes', async () => {
    const routineId = await saveRoutine({ name: 'Push A', notes: '', exercises: [{ exerciseId: 'bench-press-barbell', restSec: 120, sets: [{ type: 'normal', repsMin: 6, repsMax: 8 }, { type: 'normal', repsMin: 6, repsMax: 8 }] }] });
    const routine = (await db.routines.get(routineId))!;
    const id = await startWorkout(routine);
    // Starting again returns the same active workout.
    expect(await startWorkout(routine)).toBe(id);
    const w = (await db.workouts.get(id))!;
    expect(w.exercises[0]!.repsMax).toBe(8);
    const ex = { ...w.exercises[0]!, sets: [{ ...w.exercises[0]!.sets[0]!, weightKg: 80, reps: 8, done: true }, w.exercises[0]!.sets[1]!] };
    await updateWorkout(id, { exercises: [ex] });
    expect((await getActiveWorkout())?.exercises[0]?.sets[0]?.done).toBe(true);
    await finishWorkout(id);
    const done = (await db.workouts.get(id))!;
    expect(done.status).toBe('done');
    expect(done.exercises[0]!.sets).toHaveLength(1);
    expect(await getActiveWorkout()).toBeUndefined();

    // Next session pre-fills from this one.
    const id2 = await startWorkout(routine);
    expect((await db.workouts.get(id2))!.exercises[0]!.sets[0]!.weightKg).toBe(80);
  });

  it('adds an exercise with three empty sets when there is no history', async () => {
    const ex = await newWorkoutExercise('plank', 60);
    expect(ex.sets).toHaveLength(3);
    expect(ex.sets.every((s) => !s.done)).toBe(true);
  });

  it('drops exercises with nothing done when finishing', async () => {
    const id = await startWorkout();
    await updateWorkout(id, { exercises: [await newWorkoutExercise('plank', 60)] });
    await finishWorkout(id);
    expect((await db.workouts.get(id))!.exercises).toEqual([]);
  });
});
