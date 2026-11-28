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
  e('arnold-press', 'Arnold press (dumbbell)', 'shoulders', 'dumbbell', ['triceps'], 'weight', 'Start palms facing you at chin height, turn the palms out as you press overhead.'),
  e('overhead-press-dumbbell-standing', 'Standing overhead press (dumbbell)', 'shoulders', 'dumbbell', ['triceps', 'core']),
  e('overhead-press-smith', 'Overhead press (Smith machine)', 'shoulders', 'machine', ['triceps']),
  e('seated-overhead-press-barbell', 'Seated overhead press (barbell)', 'shoulders', 'barbell', ['triceps']),
  e('shoulder-press-plate-loaded', 'Shoulder press (plate-loaded machine)', 'shoulders', 'machine', ['triceps']),
  e('shoulder-press-kettlebell', 'Shoulder press (kettlebell)', 'shoulders', 'kettlebell', ['triceps', 'core']),
  e('push-press', 'Push press (barbell)', 'shoulders', 'barbell', ['triceps', 'quads'], 'weight', 'Short dip at the knees, drive up through the legs and finish the press with the arms.'),
  e('landmine-press-single-arm', 'Single-arm landmine press (barbell)', 'shoulders', 'barbell', ['chest', 'triceps', 'core']),
  e('handstand-push-up', 'Handstand push-up', 'shoulders', 'bodyweight', ['triceps'], 'reps', 'Advanced. Start against a wall; build up from pike push-ups first.'),
  e('pike-push-up', 'Pike push-up', 'shoulders', 'bodyweight', ['triceps'], 'reps', 'Hips high in an upside-down V, lower the head toward the floor between the hands.'),
  e('shoulder-taps', 'Shoulder taps', 'shoulders', 'bodyweight', ['core'], 'reps'),
  e('lateral-raise-band', 'Lateral raise (band)', 'shoulders', 'band', [], 'reps'),
  e('lateral-raise-machine', 'Lateral raise (machine)', 'shoulders', 'machine'),
  e('lateral-raise-single-arm-cable', 'Single-arm lateral raise (cable)', 'shoulders', 'cable'),
  e('seated-lateral-raise-dumbbell', 'Seated lateral raise (dumbbell)', 'shoulders', 'dumbbell'),
  e('front-raise-band', 'Front raise (band)', 'shoulders', 'band', [], 'reps'),
  e('front-raise-barbell', 'Front raise (barbell)', 'shoulders', 'barbell'),
  e('front-raise-cable', 'Front raise (cable)', 'shoulders', 'cable'),
  e('front-raise-dumbbell', 'Front raise (dumbbell)', 'shoulders', 'dumbbell'),
  e('front-raise-plate', 'Front raise (plate)', 'shoulders', 'other'),
  e('overhead-plate-raise', 'Overhead plate raise', 'shoulders', 'other'),
  e('rear-delt-fly-cable', 'Rear delt fly (cable)', 'shoulders', 'cable', ['back']),
  e('rear-delt-fly-machine', 'Rear delt fly (machine)', 'shoulders', 'machine', ['back']),
  e('reverse-fly-single-arm-cable', 'Single-arm reverse fly (cable)', 'shoulders', 'cable', ['back']),
  e('chest-supported-reverse-fly', 'Chest-supported reverse fly (dumbbell)', 'shoulders', 'dumbbell', ['back']),
  e('chest-supported-y-raise', 'Chest-supported Y raise (dumbbell)', 'shoulders', 'dumbbell', ['back']),
  e('y-raise-cable', 'Standing Y raise (cable)', 'shoulders', 'cable', ['back']),
  e('kettlebell-halo', 'Halo (kettlebell)', 'shoulders', 'kettlebell', ['core'], 'weight', 'Hold the bell by the horns and circle it close around the head, ribs down.'),
  e('kettlebell-around-the-world', 'Around the world (kettlebell)', 'shoulders', 'kettlebell', ['core']),
  e('upright-row-barbell', 'Upright row (barbell)', 'shoulders', 'barbell', ['back']),
  e('upright-row-cable', 'Upright row (cable)', 'shoulders', 'cable', ['back']),
  e('upright-row-dumbbell', 'Upright row (dumbbell)', 'shoulders', 'dumbbell', ['back']),
  // Arms
  e('curl-barbell', 'Curl (barbell)', 'biceps', 'barbell', ['forearms']),
  e('curl-dumbbell', 'Curl (dumbbell)', 'biceps', 'dumbbell', ['forearms']),
  e('hammer-curl', 'Hammer curl (dumbbell)', 'biceps', 'dumbbell', ['forearms']),
  e('curl-cable', 'Curl (cable)', 'biceps', 'cable'),
  e('curl-machine', 'Curl (machine)', 'biceps', 'machine'),
  e('curl-ez-bar', 'Curl (EZ bar)', 'biceps', 'barbell', ['forearms']),
  e('curl-suspension', 'Curl (suspension trainer)', 'biceps', 'other', [], 'reps'),
  e('curl-band', 'Curl (band)', 'biceps', 'band', [], 'reps'),
  e('curl-kettlebell', 'Curl (kettlebell)', 'biceps', 'kettlebell', ['forearms']),
  e('curl-plate', 'Curl (plate)', 'biceps', 'other', ['forearms']),
  e('curl-21s', '21s curl (barbell)', 'biceps', 'barbell', ['forearms'], 'weight', '7 reps bottom half, 7 top half, 7 full range, without a rest.'),
  e('curl-behind-back-cable', 'Behind-the-back curl (cable)', 'biceps', 'cable'),
  e('curl-overhead-cable', 'Overhead curl (cable)', 'biceps', 'cable'),
  e('curl-single-arm-cable', 'Single-arm curl (cable)', 'biceps', 'cable'),
  e('curl-rope-cable', 'Rope curl (cable)', 'biceps', 'cable', ['forearms']),
  e('concentration-curl', 'Concentration curl (dumbbell)', 'biceps', 'dumbbell', [], 'weight', 'Seated, upper arm braced on the inner thigh, curl without swinging.'),
  e('concentration-curl-reverse', 'Reverse-grip concentration curl (dumbbell)', 'biceps', 'dumbbell', ['forearms']),
  e('drag-curl', 'Drag curl (barbell)', 'biceps', 'barbell', [], 'weight', 'Elbows travel back as the bar slides up close to the body.'),
  e('incline-curl-dumbbell', 'Incline curl (dumbbell)', 'biceps', 'dumbbell'),
  e('spider-curl-barbell', 'Spider curl (barbell)', 'biceps', 'barbell'),
  e('spider-curl-dumbbell', 'Spider curl (dumbbell)', 'biceps', 'dumbbell'),
  e('preacher-curl-barbell', 'Preacher curl (barbell)', 'biceps', 'barbell'),
  e('preacher-curl-dumbbell', 'Preacher curl (dumbbell)', 'biceps', 'dumbbell'),
  e('preacher-curl-machine', 'Preacher curl (machine)', 'biceps', 'machine'),
  e('waiter-curl', 'Waiter curl (dumbbell)', 'biceps', 'dumbbell'),
  e('zottman-curl', 'Zottman curl (dumbbell)', 'biceps', 'dumbbell', ['forearms'], 'weight', 'Curl up palms up, turn palms down at the top, lower slowly.'),
  e('hammer-curl-cross-body', 'Cross-body hammer curl (dumbbell)', 'biceps', 'dumbbell', ['forearms']),
  e('hammer-curl-incline', 'Incline hammer curl (dumbbell)', 'biceps', 'dumbbell', ['forearms']),
  e('hammer-curl-cable', 'Hammer curl (cable)', 'biceps', 'cable', ['forearms']),
  e('hammer-curl-band', 'Hammer curl (band)', 'biceps', 'band', ['forearms'], 'reps'),
  e('pinwheel-curl', 'Pinwheel curl (dumbbell)', 'biceps', 'dumbbell', ['forearms']),
  e('reverse-curl-barbell', 'Reverse curl (barbell)', 'biceps', 'barbell', ['forearms']),
  e('reverse-curl-cable', 'Reverse curl (cable)', 'biceps', 'cable', ['forearms']),
  e('reverse-curl-dumbbell', 'Reverse curl (dumbbell)', 'biceps', 'dumbbell', ['forearms']),
  e('triceps-pushdown', 'Triceps pushdown (cable)', 'triceps', 'cable'),
  e('overhead-triceps-extension', 'Overhead triceps extension (dumbbell)', 'triceps', 'dumbbell'),
  e('skull-crusher', 'Lying triceps extension (barbell)', 'triceps', 'barbell'),
  e('close-grip-bench', 'Close-grip bench press (barbell)', 'triceps', 'barbell', ['chest']),
  e('triceps-pushdown-rope', 'Rope pushdown (cable)', 'triceps', 'cable'),
  e('triceps-pushdown-reverse-grip', 'Reverse-grip pushdown (cable)', 'triceps', 'cable', ['forearms']),
  e('triceps-pushdown-single-arm', 'Single-arm pushdown (cable)', 'triceps', 'cable'),
  e('overhead-triceps-extension-cable', 'Overhead triceps extension (cable)', 'triceps', 'cable'),
  e('overhead-triceps-extension-barbell', 'Overhead triceps extension (barbell)', 'triceps', 'barbell'),
  e('triceps-extension-single-arm-dumbbell', 'Single-arm triceps extension (dumbbell)', 'triceps', 'dumbbell'),
  e('triceps-extension-machine', 'Triceps extension (machine)', 'triceps', 'machine'),
  e('triceps-extension-suspension', 'Triceps extension (suspension trainer)', 'triceps', 'other', ['core'], 'reps'),
  e('skull-crusher-dumbbell', 'Lying triceps extension (dumbbell)', 'triceps', 'dumbbell'),
  e('jm-press', 'JM press (barbell)', 'triceps', 'barbell', ['chest'], 'weight', 'Close grip; lower the bar toward the upper chest by bending the elbows forward, then press back up.'),
  e('wide-elbow-triceps-press', 'Wide-elbow triceps press (dumbbell)', 'triceps', 'dumbbell', ['chest']),
  e('seated-triceps-press-machine', 'Seated triceps press (machine)', 'triceps', 'machine'),
  e('triceps-kickback-cable', 'Kickback (cable)', 'triceps', 'cable'),
  e('triceps-kickback-dumbbell', 'Kickback (dumbbell)', 'triceps', 'dumbbell', [], 'weight', 'Hinge forward, upper arm still and parallel to the body, straighten the elbow fully.'),
  e('diamond-push-up', 'Diamond push-up', 'triceps', 'bodyweight', ['chest'], 'reps'),
  e('triceps-dip', 'Triceps dip', 'triceps', 'bodyweight', ['chest', 'shoulders'], 'reps', 'Stay upright with elbows tucked; lower until the upper arms are about parallel to the floor.'),
  e('triceps-dip-assisted', 'Triceps dip (assisted machine)', 'triceps', 'machine', ['chest'], 'reps'),
  e('triceps-dip-weighted', 'Triceps dip (weighted)', 'triceps', 'other', ['chest', 'shoulders']),
  e('dip-machine', 'Seated dip (machine)', 'triceps', 'machine', ['chest']),
  e('bench-dip', 'Bench dip', 'triceps', 'bodyweight', ['shoulders'], 'reps'),
  e('floor-dip', 'Floor triceps dip', 'triceps', 'bodyweight', [], 'reps'),
  e('wrist-curl', 'Wrist curl (dumbbell)', 'forearms', 'dumbbell'),
  e('wrist-curl-barbell', 'Wrist curl (barbell)', 'forearms', 'barbell'),
  e('wrist-curl-behind-back', 'Behind-the-back wrist curl (barbell)', 'forearms', 'barbell'),
  e('reverse-wrist-curl-dumbbell', 'Reverse wrist curl (dumbbell)', 'forearms', 'dumbbell'),
  e('reverse-wrist-curl-barbell', 'Reverse wrist curl (barbell)', 'forearms', 'barbell'),
  e('wrist-roller', 'Wrist roller', 'forearms', 'other', [], 'reps', 'Arms out in front, roll the weight all the way up and back down under control.'),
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
  e('squat-dumbbell', 'Squat (dumbbell)', 'quads', 'dumbbell', ['glutes'], 'weight'),
  e('squat-machine', 'Squat (machine)', 'quads', 'machine', ['glutes'], 'weight'),
  e('squat-smith', 'Squat (Smith machine)', 'quads', 'machine', ['glutes'], 'weight'),
  e('squat-band', 'Squat (band)', 'quads', 'band', ['glutes'], 'reps'),
  e('squat-suspension', 'Squat (suspension trainer)', 'quads', 'other', ['glutes'], 'reps'),
  e('box-squat', 'Box squat (barbell)', 'quads', 'barbell', ['glutes', 'hamstrings'], 'weight', 'Sit back to the box under control, pause briefly without relaxing, then drive up.'),
  e('pause-squat', 'Pause squat (barbell)', 'quads', 'barbell', ['glutes', 'core'], 'weight'),
  e('zercher-squat', 'Zercher squat (barbell)', 'quads', 'barbell', ['glutes', 'core'], 'weight', 'Bar held in the crook of the elbows, chest tall, squat between the hips.'),
  e('hack-squat-barbell', 'Hack squat (barbell)', 'quads', 'barbell', ['glutes', 'hamstrings'], 'weight'),
  e('belt-squat', 'Belt squat (machine)', 'quads', 'machine', ['glutes'], 'weight'),
  e('pendulum-squat', 'Pendulum squat (machine)', 'quads', 'machine', ['glutes'], 'weight'),
  e('goblet-squat-kettlebell', 'Goblet squat (kettlebell)', 'quads', 'kettlebell', ['glutes'], 'weight'),
  e('sumo-squat', 'Sumo squat', 'quads', 'bodyweight', ['glutes'], 'reps'),
  e('sumo-squat-barbell', 'Sumo squat (barbell)', 'quads', 'barbell', ['glutes'], 'weight'),
  e('sumo-squat-dumbbell', 'Sumo squat (dumbbell)', 'quads', 'dumbbell', ['glutes'], 'weight'),
  e('sumo-squat-kettlebell', 'Sumo squat (kettlebell)', 'quads', 'kettlebell', ['glutes'], 'weight'),
  e('sissy-squat-weighted', 'Sissy squat (weighted)', 'quads', 'other', [], 'weight', 'Heels anchored, lean back as the knees travel forward; keep the range comfortable for your knees.'),
  e('pistol-squat', 'Pistol squat', 'quads', 'bodyweight', ['glutes', 'core'], 'reps'),
  e('pistol-squat-assisted', 'Pistol squat (assisted)', 'quads', 'bodyweight', ['glutes'], 'reps', 'Hold a rack or post for balance and use the arms only as much as needed.'),
  e('lateral-squat', 'Lateral squat', 'quads', 'bodyweight', ['glutes'], 'reps'),
  e('wall-sit', 'Wall sit', 'quads', 'bodyweight', ['glutes'], 'time'),
  e('leg-press-horizontal', 'Horizontal leg press (machine)', 'quads', 'machine', ['glutes'], 'weight'),
  e('leg-press-single', 'Single-leg press (machine)', 'quads', 'machine', ['glutes'], 'weight'),
  e('leg-extension-single', 'Single-leg extension (machine)', 'quads', 'machine', [], 'weight'),
  e('bulgarian-split-squat-dumbbell', 'Bulgarian split squat (dumbbell)', 'quads', 'dumbbell', ['glutes'], 'weight', 'Rear foot on a bench, most of the weight on the front leg, lower straight down.'),
  e('bulgarian-split-squat-barbell', 'Bulgarian split squat (barbell)', 'quads', 'barbell', ['glutes'], 'weight'),
  e('lunge', 'Lunge', 'quads', 'bodyweight', ['glutes'], 'reps'),
  e('lunge-barbell', 'Lunge (barbell)', 'quads', 'barbell', ['glutes'], 'weight'),
  e('lunge-dumbbell', 'Lunge (dumbbell)', 'quads', 'dumbbell', ['glutes'], 'weight'),
  e('reverse-lunge', 'Reverse lunge', 'quads', 'bodyweight', ['glutes'], 'reps'),
  e('reverse-lunge-barbell', 'Reverse lunge (barbell)', 'quads', 'barbell', ['glutes'], 'weight'),
  e('reverse-lunge-dumbbell', 'Reverse lunge (dumbbell)', 'quads', 'dumbbell', ['glutes'], 'weight'),
  e('walking-lunge-bodyweight', 'Walking lunge', 'quads', 'bodyweight', ['glutes'], 'reps'),
  e('walking-lunge-sandbag', 'Walking lunge (sandbag)', 'quads', 'other', ['glutes', 'core'], 'weight'),
  e('overhead-lunge-dumbbell', 'Overhead lunge (dumbbell)', 'quads', 'dumbbell', ['glutes', 'shoulders', 'core'], 'weight'),
  e('curtsy-lunge-dumbbell', 'Curtsy lunge (dumbbell)', 'quads', 'dumbbell', ['glutes'], 'weight'),
  e('lateral-lunge', 'Lateral lunge', 'quads', 'bodyweight', ['glutes'], 'reps'),
  e('jumping-lunge', 'Jumping lunge', 'quads', 'bodyweight', ['glutes', 'calves'], 'reps'),
  e('step-up', 'Step-up', 'quads', 'bodyweight', ['glutes'], 'reps'),
  e('step-up-dumbbell', 'Step-up (dumbbell)', 'quads', 'dumbbell', ['glutes'], 'weight'),
  e('jump-squat', 'Jump squat', 'quads', 'bodyweight', ['glutes', 'calves'], 'reps'),
  e('box-jump', 'Box jump', 'quads', 'bodyweight', ['glutes', 'calves'], 'reps', 'Land softly with knees bent and step down rather than jumping down.'),
  e('lateral-box-jump', 'Lateral box jump', 'quads', 'bodyweight', ['glutes', 'calves'], 'reps'),
  e('frog-jump', 'Frog jumps', 'quads', 'bodyweight', ['glutes', 'calves'], 'reps'),
  e('romanian-deadlift', 'Romanian deadlift (barbell)', 'hamstrings', 'barbell', ['glutes', 'back']),
  e('romanian-deadlift-dumbbell', 'Romanian deadlift (dumbbell)', 'hamstrings', 'dumbbell', ['glutes']),
  e('leg-curl-lying', 'Lying leg curl (machine)', 'hamstrings', 'machine'),
  e('leg-curl-seated', 'Seated leg curl (machine)', 'hamstrings', 'machine'),
  e('leg-curl-standing', 'Standing leg curl (machine)', 'hamstrings', 'machine'),
  e('romanian-deadlift-smith', 'Romanian deadlift (Smith machine)', 'hamstrings', 'machine', ['glutes', 'back']),
  e('single-leg-rdl-barbell', 'Single-leg Romanian deadlift (barbell)', 'hamstrings', 'barbell', ['glutes', 'core']),
  e('single-leg-rdl-dumbbell', 'Single-leg Romanian deadlift (dumbbell)', 'hamstrings', 'dumbbell', ['glutes', 'core'], 'weight', 'Hinge on one leg with the hips square, reach the free leg back, keep a soft standing knee.'),
  e('straight-leg-deadlift', 'Straight-leg deadlift (barbell)', 'hamstrings', 'barbell', ['glutes', 'back']),
  e('good-morning', 'Good morning (barbell)', 'hamstrings', 'barbell', ['glutes', 'back'], 'weight', 'Bar on the upper back, soft knees, push the hips back with a flat back; start light.'),
  e('glute-ham-raise', 'Glute-ham raise', 'hamstrings', 'bodyweight', ['glutes'], 'reps'),
  e('nordic-curl', 'Nordic hamstring curl', 'hamstrings', 'bodyweight', [], 'reps', 'Knees anchored, lower the body forward as slowly as you can; use your hands to catch and push back up.'),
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
  e('ab-scissors', 'Ab scissors', 'core', 'bodyweight', [], 'reps'),
  e('bicycle-crunch', 'Bicycle crunch', 'core', 'bodyweight', [], 'reps'),
  e('bicycle-crunch-raised-legs', 'Bicycle crunch (raised legs)', 'core', 'bodyweight', [], 'reps'),
  e('pallof-press', 'Pallof press (cable)', 'core', 'cable', ['shoulders'], 'weight', 'Stand side-on to the cable, press the handle straight out and resist the pull to turn.'),
  e('cable-twist-low-high', 'Cable twist (low to high)', 'core', 'cable', ['shoulders']),
  e('cable-twist-high-low', 'Cable twist (high to low)', 'core', 'cable', ['shoulders']),
  e('crunch', 'Crunch', 'core', 'bodyweight', [], 'reps', 'Lower back stays down; curl the ribs toward the hips, not the chin to the chest.'),
  e('crunch-machine', 'Crunch (machine)', 'core', 'machine'),
  e('crunch-weighted', 'Crunch (weighted)', 'core', 'other'),
  e('decline-crunch', 'Decline crunch', 'core', 'bodyweight', [], 'reps'),
  e('decline-crunch-weighted', 'Decline crunch (weighted)', 'core', 'other'),
  e('dragon-flag', 'Dragon flag', 'core', 'bodyweight', [], 'reps', 'Advanced. Grip the bench behind your head, keep a straight line from shoulders to feet, lower slowly.'),
  e('dragonfly', 'Dragonfly', 'core', 'bodyweight', [], 'reps', 'A bent-knee build-up to the dragon flag; lower with control.'),
  e('elbow-to-knee', 'Elbow to knee crunch', 'core', 'bodyweight', [], 'reps'),
  e('flutter-kicks', 'Flutter kicks', 'core', 'bodyweight', [], 'reps'),
  e('hanging-knee-raise', 'Hanging knee raise', 'core', 'bodyweight', ['forearms'], 'reps'),
  e('heel-taps', 'Heel taps', 'core', 'bodyweight', [], 'reps'),
  e('hollow-rock', 'Hollow rock', 'core', 'bodyweight', [], 'reps', 'Lower back pressed down, arms and legs long, rock as one piece.'),
  e('jackknife-suspension', 'Jackknife (suspension trainer)', 'core', 'other', ['shoulders'], 'reps'),
  e('jackknife-sit-up', 'Jackknife sit-up', 'core', 'bodyweight', [], 'reps'),
  e('knee-raise-parallel-bars', 'Knee raise (parallel bars)', 'core', 'bodyweight', [], 'reps'),
  e('l-sit', 'L-sit hold', 'core', 'bodyweight', ['triceps', 'quads'], 'time', 'Press down through straight arms, lift legs to hip height and hold.'),
  e('landmine-180', 'Landmine 180', 'core', 'barbell', ['shoulders'], 'weight', 'Arms long, turn through the hips and trunk to move the bar side to side.'),
  e('leg-raise-parallel-bars', 'Leg raise (parallel bars)', 'core', 'bodyweight', [], 'reps'),
  e('lying-knee-raise', 'Lying knee raise', 'core', 'bodyweight', [], 'reps'),
  e('lying-leg-raise', 'Lying leg raise', 'core', 'bodyweight', [], 'reps'),
  e('oblique-crunch', 'Oblique crunch', 'core', 'bodyweight', [], 'reps'),
  e('reverse-crunch', 'Reverse crunch', 'core', 'bodyweight', [], 'reps'),
  e('reverse-plank', 'Reverse plank', 'core', 'bodyweight', ['glutes', 'shoulders'], 'time'),
  e('russian-twist', 'Russian twist', 'core', 'bodyweight', [], 'reps'),
  e('russian-twist-weighted', 'Russian twist (weighted)', 'core', 'other'),
  e('side-bend-bench', 'Side bend (bench)', 'core', 'bodyweight', [], 'reps'),
  e('side-bend-dumbbell', 'Side bend (dumbbell)', 'core', 'dumbbell'),
  e('sit-up', 'Sit-up', 'core', 'bodyweight', [], 'reps'),
  e('sit-up-weighted', 'Sit-up (weighted)', 'core', 'other'),
  e('spiderman-plank', 'Spiderman plank', 'core', 'bodyweight', ['shoulders'], 'reps'),
  e('toe-touch-crunch', 'Toe touch crunch', 'core', 'bodyweight', [], 'reps'),
  e('toes-to-bar', 'Toes to bar', 'core', 'bodyweight', ['forearms', 'back'], 'reps'),
  e('torso-rotation-machine', 'Torso rotation (machine)', 'core', 'machine'),
  e('v-up', 'V-up', 'core', 'bodyweight', [], 'reps'),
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

/** Extra words a muscle can be searched by (e.g. "abs" finds core exercises). */
const MUSCLE_ALIASES: Partial<Record<Muscle, string>> = { core: 'abs abdominals obliques' };

export function searchExercises(list: Exercise[], query: string, muscle?: Muscle | '', equipment?: Equip | ''): Exercise[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return list
    .filter((x) => (!muscle || x.primary === muscle || x.secondary.includes(muscle)) && (!equipment || x.equipment === equipment))
    .filter((x) => words.every((w) => `${x.name} ${x.id.replace(/-/g, ' ')} ${x.primary} ${x.equipment} ${MUSCLE_ALIASES[x.primary] ?? ''}`.toLowerCase().includes(w)))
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
