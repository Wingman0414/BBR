/**
 * BBR's own exercise list. Names are generic movement names; descriptions are written
 * for BBR. No third-party exercise media or text is used.
 */

export type Muscle =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'forearms'
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'core' | 'full body' | 'cardio';

export type Equip = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'kettlebell' | 'band' | 'other';

/** How a set is measured. */
/** weight: load × reps; reps: reps only; time: hold or work time; distance: distance and time (cardio). */
export type ExerciseKind = 'weight' | 'reps' | 'time' | 'distance';

export interface Exercise {
  id: string;
  name: string;
  primary: Muscle;
  secondary: Muscle[];
  equipment: Equip;
  kind: ExerciseKind;
  /** Short how-to written for BBR. */
  cue?: string;
  custom?: boolean;
}

export const MUSCLES: Muscle[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core', 'full body', 'cardio'];
export const EQUIPMENT: Equip[] = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'other'];

const e = (id: string, name: string, primary: Muscle, equipment: Equip, secondary: Muscle[] = [], kind: ExerciseKind = 'weight', cue?: string): Exercise => ({
  id, name, primary, secondary, equipment, kind, cue,
});

export const EXERCISES: Exercise[] = [
  // Chest
  e('bench-press-barbell', 'Bench press (barbell)', 'chest', 'barbell', ['triceps', 'shoulders'], 'weight', 'Shoulder blades pulled back, bar to mid-chest, press up and slightly back.'),
  e('bench-press-dumbbell', 'Bench press (dumbbell)', 'chest', 'dumbbell', ['triceps', 'shoulders']),
  e('incline-bench-barbell', 'Incline bench press (barbell)', 'chest', 'barbell', ['shoulders', 'triceps']),
  e('incline-press-dumbbell', 'Incline press (dumbbell)', 'chest', 'dumbbell', ['shoulders', 'triceps']),
  e('chest-press-machine', 'Chest press (machine)', 'chest', 'machine', ['triceps']),
  e('cable-fly', 'Cable fly', 'chest', 'cable', ['shoulders']),
  e('dumbbell-fly', 'Fly (dumbbell)', 'chest', 'dumbbell'),
  e('push-up', 'Push-up', 'chest', 'bodyweight', ['triceps', 'core'], 'reps', 'Body in one line, chest to just above the floor.'),
  e('dip', 'Dip', 'chest', 'bodyweight', ['triceps'], 'reps'),
  // Back
  e('deadlift-barbell', 'Deadlift (barbell)', 'back', 'barbell', ['hamstrings', 'glutes', 'forearms'], 'weight', 'Bar over mid-foot, brace, push the floor away, keep the bar close.'),
  e('barbell-row', 'Bent-over row (barbell)', 'back', 'barbell', ['biceps']),
  e('dumbbell-row', 'One-arm row (dumbbell)', 'back', 'dumbbell', ['biceps']),
  e('pull-up', 'Pull-up', 'back', 'bodyweight', ['biceps'], 'reps'),
  e('chin-up', 'Chin-up', 'back', 'bodyweight', ['biceps'], 'reps'),
  e('lat-pulldown', 'Lat pulldown (cable)', 'back', 'cable', ['biceps']),
  e('seated-cable-row', 'Seated row (cable)', 'back', 'cable', ['biceps']),
  e('machine-row', 'Row (machine)', 'back', 'machine', ['biceps']),
  e('face-pull', 'Face pull (cable)', 'shoulders', 'cable', ['back']),
  e('band-pull-apart', 'Pull-apart (band)', 'shoulders', 'band', ['back'], 'reps'),
  // Shoulders
  e('overhead-press-barbell', 'Overhead press (barbell)', 'shoulders', 'barbell', ['triceps', 'core']),
  e('shoulder-press-dumbbell', 'Shoulder press (dumbbell)', 'shoulders', 'dumbbell', ['triceps']),
  e('shoulder-press-machine', 'Shoulder press (machine)', 'shoulders', 'machine', ['triceps']),
  e('lateral-raise-dumbbell', 'Lateral raise (dumbbell)', 'shoulders', 'dumbbell'),
  e('lateral-raise-cable', 'Lateral raise (cable)', 'shoulders', 'cable'),
  e('rear-delt-fly', 'Rear delt fly (dumbbell)', 'shoulders', 'dumbbell', ['back']),
  // Arms
  e('curl-barbell', 'Curl (barbell)', 'biceps', 'barbell', ['forearms']),
  e('curl-dumbbell', 'Curl (dumbbell)', 'biceps', 'dumbbell', ['forearms']),
  e('hammer-curl', 'Hammer curl (dumbbell)', 'biceps', 'dumbbell', ['forearms']),
  e('curl-cable', 'Curl (cable)', 'biceps', 'cable'),
  e('triceps-pushdown', 'Triceps pushdown (cable)', 'triceps', 'cable'),
  e('overhead-triceps-extension', 'Overhead triceps extension (dumbbell)', 'triceps', 'dumbbell'),
  e('skull-crusher', 'Lying triceps extension (barbell)', 'triceps', 'barbell'),
  e('close-grip-bench', 'Close-grip bench press (barbell)', 'triceps', 'barbell', ['chest']),
  e('wrist-curl', 'Wrist curl (dumbbell)', 'forearms', 'dumbbell'),
  // Legs
  e('back-squat', 'Back squat (barbell)', 'quads', 'barbell', ['glutes', 'core'], 'weight', 'Brace, sit between the hips, knees track over toes, stand up through the whole foot.'),
  e('front-squat', 'Front squat (barbell)', 'quads', 'barbell', ['glutes', 'core']),
  e('goblet-squat', 'Goblet squat (dumbbell)', 'quads', 'dumbbell', ['glutes']),
  e('leg-press', 'Leg press (machine)', 'quads', 'machine', ['glutes']),
  e('hack-squat', 'Hack squat (machine)', 'quads', 'machine', ['glutes']),
  e('leg-extension', 'Leg extension (machine)', 'quads', 'machine'),
  e('split-squat-dumbbell', 'Split squat (dumbbell)', 'quads', 'dumbbell', ['glutes']),
  e('walking-lunge', 'Walking lunge (dumbbell)', 'quads', 'dumbbell', ['glutes']),
  e('bodyweight-squat', 'Squat (bodyweight)', 'quads', 'bodyweight', ['glutes'], 'reps'),
  e('romanian-deadlift', 'Romanian deadlift (barbell)', 'hamstrings', 'barbell', ['glutes', 'back']),
  e('romanian-deadlift-dumbbell', 'Romanian deadlift (dumbbell)', 'hamstrings', 'dumbbell', ['glutes']),
  e('leg-curl-lying', 'Lying leg curl (machine)', 'hamstrings', 'machine'),
  e('leg-curl-seated', 'Seated leg curl (machine)', 'hamstrings', 'machine'),
  e('hip-thrust', 'Hip thrust (barbell)', 'glutes', 'barbell', ['hamstrings']),
  e('glute-bridge', 'Glute bridge', 'glutes', 'bodyweight', ['hamstrings'], 'reps'),
  e('kettlebell-swing', 'Swing (kettlebell)', 'glutes', 'kettlebell', ['hamstrings', 'core']),
  e('calf-raise-standing', 'Standing calf raise (machine)', 'calves', 'machine'),
  e('calf-raise-seated', 'Seated calf raise (machine)', 'calves', 'machine'),
  // Core
  e('plank', 'Plank', 'core', 'bodyweight', [], 'time', 'Forearms under shoulders, squeeze glutes, keep a straight line.'),
  e('side-plank', 'Side plank', 'core', 'bodyweight', [], 'time'),
  e('hanging-leg-raise', 'Hanging leg raise', 'core', 'bodyweight', [], 'reps'),
  e('cable-crunch', 'Kneeling crunch (cable)', 'core', 'cable'),
  e('ab-wheel', 'Ab wheel rollout', 'core', 'other', [], 'reps'),
  e('dead-bug', 'Dead bug', 'core', 'bodyweight', [], 'reps'),
  // Full body and cardio
  e('farmer-carry', "Farmer's carry (dumbbell)", 'full body', 'dumbbell', ['forearms', 'core'], 'time'),
  e('burpee', 'Burpee', 'full body', 'bodyweight', [], 'reps'),
  e('treadmill', 'Treadmill', 'cardio', 'machine', [], 'distance'),
  e('rower', 'Rowing machine', 'cardio', 'machine', ['back'], 'distance'),
  e('bike', 'Stationary bike', 'cardio', 'machine', ['quads'], 'distance'),
  e('stair-climber', 'Stair climber', 'cardio', 'machine', ['glutes'], 'time'),
  e('run-outdoor', 'Running (outdoor)', 'cardio', 'other', ['calves'], 'distance'),
  e('walk', 'Walking', 'cardio', 'other', [], 'distance'),
  e('cycling-outdoor', 'Cycling (outdoor)', 'cardio', 'other', ['quads'], 'distance'),
  e('jump-rope', 'Jump rope', 'cardio', 'other', ['calves'], 'time'),
];

/** Equipment typically available for each training setup from onboarding. */
export const EQUIPMENT_BY_SETUP: Record<'commercial' | 'home' | 'minimal', Equip[]> = {
  commercial: EQUIPMENT,
  home: ['barbell', 'dumbbell', 'bodyweight', 'kettlebell', 'band', 'other'],
  minimal: ['bodyweight', 'band', 'other'],
};

export function searchExercises(list: Exercise[], query: string, muscle?: Muscle | '', equipment?: Equip | ''): Exercise[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return list
    .filter((x) => (!muscle || x.primary === muscle || x.secondary.includes(muscle)) && (!equipment || x.equipment === equipment))
    .filter((x) => words.every((w) => `${x.name} ${x.primary} ${x.equipment}`.toLowerCase().includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Alternatives for a swap: same primary muscle and kind, available with the user's equipment,
 * ranked by shared secondary muscles.
 */
export function substitutes(target: Exercise, list: Exercise[], available: Equip[]): Exercise[] {
  return list
    .filter((x) => x.id !== target.id && x.primary === target.primary && available.includes(x.equipment))
    .map((x) => ({ x, score: x.secondary.filter((m) => target.secondary.includes(m)).length + (x.kind === target.kind ? 2 : 0) }))
    .sort((a, b) => b.score - a.score || a.x.name.localeCompare(b.x.name))
    .map((s) => s.x);
}
