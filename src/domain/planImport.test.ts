import { EXERCISES } from './exercises';
import { guessMuscle, matchExercises, parsePlan, plannedSets, SURE_MATCH } from './planImport';

const PASTE = `Monday — Chest & Back

Exercise\tSets\tReps\tPrimary target
Low Incline Smith Press\t3\t8–12\tUpper chest
Machine Chest Press\t3\t8–12\tMiddle chest
High-to-Low Cable Fly\t2\t12–15\tLower chest
Neutral-Grip Lat Pulldown\t3\t8–12\tLats, teres major
Chest-Supported Wide Row\t3\t8–12\tRhomboids, middle traps
Single-Arm Cable Lat Row\t2\t10–12\tLats
Cable Y-Raise\t2\t12–20\tLower traps
Dumbbell Shrug\t2\t10–15\tUpper traps`;

describe('parsePlan', () => {
  it('reads a tab table with a heading, skipping the header row', () => {
    const p = parsePlan(PASTE);
    expect(p.title).toBe('Monday — Chest & Back');
    expect(p.rows).toHaveLength(8);
    expect(p.rows[0]).toEqual({ name: 'Low Incline Smith Press', sets: 3, repsMin: 8, repsMax: 12, target: 'Upper chest' });
    expect(p.rows[6]).toMatchObject({ name: 'Cable Y-Raise', sets: 2, repsMin: 12, repsMax: 20 });
  });

  it('reads markdown tables, wide spaces and "3x8-12" lines', () => {
    const md = parsePlan('| Exercise | Sets | Reps |\n|---|---|---|\n| **Lat pulldown** | 3 | 10 |');
    expect(md.rows).toEqual([{ name: 'Lat pulldown', sets: 3, repsMin: 10, repsMax: 10 }]);
    expect(parsePlan('Bench press    4    6-8').rows[0]).toMatchObject({ name: 'Bench press', sets: 4, repsMin: 6, repsMax: 8 });
    expect(parsePlan('1. Squat: 5 x 5\n- Plank — 3×45s\n• Curls 3 sets of 12').rows).toEqual([
      { name: 'Squat', sets: 5, repsMin: 5, repsMax: 5 },
      { name: 'Plank', sets: 3, durationSec: 45 },
      { name: 'Curls', sets: 3, repsMin: 12, repsMax: 12 },
    ]);
  });

  it('ignores chatter and caps silly set counts', () => {
    expect(parsePlan("I'd start with the following exercises:\nHave fun!").rows).toEqual([]);
    expect(parsePlan('Row\t99\t10').rows[0]!.sets).toBe(20);
  });
});

describe('matching', () => {
  const best = (name: string) => matchExercises(name, EXERCISES)[0];

  it('finds sure matches for plainly named lifts', () => {
    expect(best('Machine Chest Press')?.exercise.id).toBe('chest-press-machine');
    expect(best('Machine Chest Press')!.score).toBeGreaterThanOrEqual(SURE_MATCH);
    expect(best('Neutral-Grip Lat Pulldown')?.exercise.equipment).toBe('cable');
    expect(best('Low Incline Smith Press')?.exercise.id).toBe('incline-bench-smith');
  });

  it('respects the equipment named and the direction of a fly', () => {
    // A move the library lacks is never picked for you.
    expect(best('Zorbo Shrug (dumbbell)')?.score ?? 0).toBeLessThan(SURE_MATCH);
    expect(best('Dumbbell Shrug')?.exercise.name).toBe('Shrug (dumbbell)');
    expect(best('High-to-Low Cable Fly')?.exercise.id).not.toBe('cable-fly-low');
    expect(best('Low-to-High Cable Fly')?.exercise.id).toBe('cable-fly-low');
  });

  it('guesses a main muscle for a custom exercise', () => {
    expect(guessMuscle({ name: 'Cable Y-Raise', sets: 2, target: 'Lower traps' })).toBe('upper back');
    expect(guessMuscle({ name: 'Mystery move', sets: 2 })).toBe('full body');
  });

  it('shapes sets for the exercise kind', () => {
    expect(plannedSets({ name: 'x', sets: 2, repsMin: 8, repsMax: 12 }, 'weight')).toEqual([{ type: 'normal', repsMin: 8, repsMax: 12 }, { type: 'normal', repsMin: 8, repsMax: 12 }]);
    expect(plannedSets({ name: 'x', sets: 1, durationSec: 45 }, 'time')).toEqual([{ type: 'normal', durationSec: 45 }]);
  });
});
