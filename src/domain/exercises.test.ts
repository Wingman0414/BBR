import { CORE_EXERCISES, EXERCISES, EQUIPMENT_BY_SETUP, MUSCLES, searchExercises, substitutes, worksMuscle } from './exercises';

describe('exercise library', () => {
  it('has unique ids', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
  });
  it('searches by words, muscle and equipment', () => {
    expect(searchExercises(EXERCISES, 'bench barbell').map((e) => e.id)).toContain('bench-press-barbell');
    expect(searchExercises(EXERCISES, '', 'hamstrings', 'machine').every((e) => e.equipment === 'machine')).toBe(true);
  });
  it('covers a full set of ab exercises, findable by "abs"', () => {
    const core = EXERCISES.filter((e) => e.primary === 'core');
    expect(core.length).toBeGreaterThanOrEqual(45);
    expect(new Set(EXERCISES.map((e) => e.name.toLowerCase())).size).toBe(EXERCISES.length);
    const abs = searchExercises(EXERCISES, 'abs').map((e) => e.id);
    expect(abs).toEqual(expect.arrayContaining(['crunch', 'v-up', 'toes-to-bar', 'pallof-press', 'plank']));
    expect(EXERCISES.find((e) => e.id === 'l-sit')?.kind).toBe('time');
    expect(EXERCISES.find((e) => e.id === 'crunch-machine')?.kind).toBe('weight');
  });
  it('covers a full set of shoulder exercises', () => {
    expect(EXERCISES.filter((e) => e.primary === 'shoulders').length).toBeGreaterThanOrEqual(40);
    expect(searchExercises(EXERCISES, 'raise', 'shoulders').length).toBeGreaterThanOrEqual(12);
    expect(EXERCISES.find((e) => e.id === 'pike-push-up')?.kind).toBe('reps');
  });
  it('covers a full set of biceps exercises', () => {
    expect(EXERCISES.filter((e) => e.primary === 'biceps').length).toBeGreaterThanOrEqual(34);
    expect(searchExercises(CORE_EXERCISES, 'preacher').length).toBe(3);
  });
  it('covers a full set of triceps exercises, findable by common names', () => {
    expect(EXERCISES.filter((e) => e.primary === 'triceps').length).toBeGreaterThanOrEqual(25);
    expect(searchExercises(EXERCISES, 'skull crusher').map((e) => e.id)).toEqual(expect.arrayContaining(['skull-crusher', 'skull-crusher-dumbbell']));
    expect(searchExercises(EXERCISES, 'pushdown').length).toBeGreaterThanOrEqual(4);
  });
  it('includes the forearm list', () => {
    expect(CORE_EXERCISES.filter((e) => e.primary === 'forearms').length).toBe(6);
  });
  it('covers a full set of quad exercises', () => {
    expect(EXERCISES.filter((e) => e.primary === 'quads').length).toBeGreaterThanOrEqual(50);
    expect(searchExercises(EXERCISES, 'lunge', 'quads').length).toBeGreaterThanOrEqual(12);
    expect(EXERCISES.find((e) => e.id === 'wall-sit')?.kind).toBe('time');
  });
  it('includes the hamstring list', () => {
    expect(CORE_EXERCISES.filter((e) => e.primary === 'hamstrings').length).toBe(12);
    expect(searchExercises(CORE_EXERCISES, 'romanian deadlift').length).toBe(5);
  });
  it('covers calves, glutes, hips and back', () => {
    const count = (m: string) => EXERCISES.filter((e) => e.primary === m).length;
    expect(count('calves')).toBeGreaterThanOrEqual(12);
    expect(count('glutes')).toBeGreaterThanOrEqual(28);
    expect(count('lats') + count('upper back') + count('lower back')).toBeGreaterThanOrEqual(55);
    expect(searchExercises(EXERCISES, 'lats').map((e) => e.id)).toContain('pull-up');
    expect(searchExercises(CORE_EXERCISES, 'adduction').length).toBe(2);
    expect(searchExercises(EXERCISES, 'abduction').map((e) => e.id)).toContain('hip-abduction-machine');
  });
  it('splits back and hip muscles into their own groups', () => {
    const primary = (id: string) => EXERCISES.find((e) => e.id === id)?.primary;
    expect(primary('pull-up')).toBe('lats');
    expect(primary('barbell-row')).toBe('upper back');
    expect(primary('back-extension')).toBe('lower back');
    expect(primary('hip-abduction-machine')).toBe('abductors');
    expect(primary('hip-adduction-cable')).toBe('adductors');
    expect(EXERCISES.some((e) => e.primary === 'back' || e.secondary.includes('back'))).toBe(false);
    expect(MUSCLES).not.toContain('back');
    expect(searchExercises(EXERCISES, '', 'lower back').map((e) => e.id)).toEqual(expect.arrayContaining(['deadlift-barbell', 'superman']));
    expect(searchExercises(EXERCISES, '', 'lower back').every((e) => e.primary === 'lower back')).toBe(true);
    expect(searchExercises(CORE_EXERCISES, '', 'abductors').map((e) => e.id).sort()).toEqual(['hip-abduction-cable', 'hip-abduction-machine']);
    expect(searchExercises(EXERCISES, 'back').map((e) => e.id)).toEqual(expect.arrayContaining(['pull-up', 'barbell-row', 'superman']));
  });
  it('filters by main muscle only, so a muscle shows only its own exercises', () => {
    const shoulders = searchExercises(EXERCISES, '', 'shoulders');
    expect(shoulders.length).toBeGreaterThan(10);
    expect(shoulders.every((e) => e.primary === 'shoulders')).toBe(true);
    expect(shoulders.map((e) => e.id)).not.toContain('air-bike');
    const legacy = { id: 'c1', name: 'My row', primary: 'back' as const, secondary: [], equipment: 'cable' as const, kind: 'weight' as const, custom: true };
    expect(searchExercises([legacy], '', 'lats')).toHaveLength(1);
  });
  it('counts an older custom "back" exercise in every back group', () => {
    const legacy = { id: 'c1', name: 'My row', primary: 'back' as const, secondary: [], equipment: 'cable' as const, kind: 'weight' as const, custom: true };
    expect(worksMuscle(legacy, 'lats')).toBe(true);
    expect(worksMuscle(legacy, 'upper back')).toBe(true);
    expect(worksMuscle(legacy, 'chest')).toBe(false);
  });
  it('covers chest, full body, cardio and neck', () => {
    const count = (m: string) => EXERCISES.filter((e) => e.primary === m).length;
    expect(count('chest')).toBeGreaterThanOrEqual(48);
    expect(count('full body')).toBeGreaterThanOrEqual(45);
    expect(CORE_EXERCISES.filter((e) => e.primary === 'neck').length).toBe(4);
    const cardio = EXERCISES.filter((e) => e.primary === 'cardio');
    expect(cardio.length).toBeGreaterThanOrEqual(24);
    expect(cardio.every((e) => e.kind === 'time' || e.kind === 'distance')).toBe(true);
  });
  it('suggests substitutes for the same muscle with available equipment', () => {
    const bench = EXERCISES.find((e) => e.id === 'bench-press-barbell')!;
    const home = substitutes(bench, EXERCISES, EQUIPMENT_BY_SETUP.minimal);
    expect(home.length).toBeGreaterThan(0);
    expect(home.every((e) => e.primary === 'chest' && EQUIPMENT_BY_SETUP.minimal.includes(e.equipment))).toBe(true);
    expect(substitutes(bench, EXERCISES, EQUIPMENT_BY_SETUP.commercial)[0]?.id).not.toBe('bench-press-barbell');
  });
});

describe('exercise catalog (added 2 Dec 2026)', () => {
  const extra = EXERCISES.slice(CORE_EXERCISES.length);
  it('adds thousands of moves without repeating names or ids', () => {
    expect(extra.length).toBeGreaterThan(4000);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    expect(new Set(EXERCISES.map((e) => e.name.toLowerCase())).size).toBe(EXERCISES.length);
    // Male and female versions of a move are one exercise.
    expect(extra.some((e) => /\((?:fe)?male\)/i.test(e.name))).toBe(false);
  });
  it('gives every catalog move a known muscle, equipment and kind, and secondary muscles for loaded moves', () => {
    for (const e of extra) {
      expect(MUSCLES).toContain(e.primary);
      expect(e.secondary).not.toContain(e.primary);
      e.secondary.forEach((m) => expect(MUSCLES).toContain(m));
    }
    const loaded = extra.filter((e) => e.kind === 'weight' || e.kind === 'reps');
    expect(loaded.filter((e) => e.secondary.length > 0).length / loaded.length).toBeGreaterThan(0.95);
  });
  it('uses BBR naming and finds moves the hand-written list lacked', () => {
    const find = (name: string) => EXERCISES.find((e) => e.name === name);
    expect(find('Front squat (kettlebell)')).toMatchObject({ primary: 'quads', equipment: 'kettlebell', kind: 'weight' });
    expect(find('Curtsey squat')).toMatchObject({ primary: 'quads', equipment: 'bodyweight', kind: 'reps' });
    expect(find('Curtsey squat')!.secondary.length).toBeGreaterThan(0);
    expect(searchExercises(EXERCISES, 'stretch', 'hamstrings').every((e) => e.kind === 'time')).toBe(true);
  });
});
