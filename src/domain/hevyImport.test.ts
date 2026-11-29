import { EXERCISES } from './exercises';
import { customFromTitle, matchExercise, parseHevyCsv, parseHevyDate, toWorkoutExercises } from './hevyImport';

const LBS = `"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_lbs","reps","distance_miles","duration_seconds","rpe"
"Push Day","15 Jul 2026, 09:52","15 Jul 2026, 11:01","Felt strong","Bench Press (Barbell)",,"",0,"warmup",95,10,,,
"Push Day","15 Jul 2026, 09:52","15 Jul 2026, 11:01","Felt strong","Bench Press (Barbell)",,"",1,"normal",185,5,,,8.5
"Push Day","15 Jul 2026, 09:52","15 Jul 2026, 11:01","Felt strong","Lateral Raise (Dumbbell)",0,"",0,"dropset",20,12,,,
"Push Day","15 Jul 2026, 09:52","15 Jul 2026, 11:01","Felt strong","Triceps Pushdown",0,"",0,"failure",50,15,,,
"Push Day","15 Jul 2026, 09:52","15 Jul 2026, 11:01","Felt strong","Pull Up",,"",0,"normal",,8,,,
"Cardio","16 Jul 2026, 07:00","16 Jul 2026, 07:30","","Running",,"",0,"normal",,,3.1,1800,
"Bad","not a date","","","Bench Press (Barbell)",,"",0,"normal",100,5,,,
`;

describe('Hevy CSV', () => {
  it('reads dates in local time', () => {
    expect(new Date(parseHevyDate('15 Jul 2026, 09:52')).toString()).toBe(new Date(2026, 6, 15, 9, 52).toString());
    expect(parseHevyDate('2026-07-15T09:52:00Z')).toBe(Date.UTC(2026, 6, 15, 9, 52));
    expect(parseHevyDate('nope')).toBeNaN();
  });

  it('groups sets into workouts and exercises, converting pounds and miles', () => {
    const p = parseHevyCsv(LBS);
    expect(p.workouts.map((w) => w.name)).toEqual(['Push Day', 'Cardio']);
    expect(p.skippedRows).toBe(1);
    const push = p.workouts[0]!;
    expect(push.notes).toBe('Felt strong');
    expect(push.finishedAt! - push.startedAt).toBe(69 * 60000);
    expect(push.exercises.map((e) => e.title)).toEqual(['Bench Press (Barbell)', 'Lateral Raise (Dumbbell)', 'Triceps Pushdown', 'Pull Up']);
    const bench = push.exercises[0]!.sets;
    expect(bench[0]).toMatchObject({ type: 'warmup', weightKg: 43.09, reps: 10, done: true });
    expect(bench[1]).toMatchObject({ type: 'normal', weightKg: 83.91, reps: 5, rpe: 8.5 });
    expect(push.exercises[1]!.sets[0]!.type).toBe('drop');
    expect(push.exercises[2]!.sets[0]!.type).toBe('normal'); // failure counts as a working set
    const run = p.workouts[1]!.exercises[0]!.sets[0]!;
    expect(run).toMatchObject({ distanceM: 4989, durationSec: 1800 });
    expect(p.exerciseTitles.find((t) => t.title === 'Running')!.kind).toBe('distance');
    expect(p.exerciseTitles.find((t) => t.title === 'Pull Up')!.kind).toBe('reps');
  });

  it('reads kilogram exports too, and keeps supersets together', () => {
    const kg = `title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe
Legs,"1 Aug 2026, 18:00","1 Aug 2026, 19:00",,Squat (Barbell),,,0,normal,100,5,,,
Legs,"1 Aug 2026, 18:00","1 Aug 2026, 19:00",,Leg Extension (Machine),1,,0,normal,50,12,,,
Legs,"1 Aug 2026, 18:00","1 Aug 2026, 19:00",,Lying Leg Curl (Machine),1,,0,normal,40,12,,,
`;
    const w = parseHevyCsv(kg).workouts[0]!;
    expect(w.exercises[0]!.sets[0]!.weightKg).toBe(100);
    const ex = toWorkoutExercises(w, (t) => t);
    expect(ex.map((e) => e.supersetGroup)).toEqual([undefined, 1, 1]);
  });
});

describe('exercise matching', () => {
  const m = (t: string) => matchExercise(t, EXERCISES)?.name;
  it('matches common Hevy names to the BBR library', () => {
    expect(m('Bench Press (Barbell)')).toBe('Bench press (barbell)');
    expect(m('Squat (Barbell)')).toBe('Back squat (barbell)');
    expect(m('Pull Up')).toBe('Pull-up');
    expect(m('Lat Pulldown (Cable)')).toBe('Lat pulldown (cable)');
    expect(m('Bicep Curl (Dumbbell)')).toBe('Curl (dumbbell)');
    expect(m('Triceps Pushdown')).toBe('Triceps pushdown (cable)');
    expect(m('Leg Press (Machine)')).toBe('Leg press (machine)');
  });

  it('leaves unknown names unmatched and builds a custom exercise for them', () => {
    expect(m('Zorbo Twist (Machine)')).toBeUndefined();
    expect(customFromTitle('Zorbo Twist (Machine)', 'weight')).toMatchObject({ name: 'Zorbo Twist (Machine)', equipment: 'machine', kind: 'weight', custom: true });
    expect(customFromTitle('Running', 'distance')).toMatchObject({ primary: 'cardio', equipment: 'bodyweight' });
  });
});
