import { EXERCISES, EQUIPMENT_BY_SETUP, searchExercises, substitutes } from './exercises';

describe('exercise library', () => {
  it('has unique ids', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
  });
  it('searches by words, muscle and equipment', () => {
    expect(searchExercises(EXERCISES, 'bench barbell').map((e) => e.id)).toContain('bench-press-barbell');
    expect(searchExercises(EXERCISES, '', 'hamstrings', 'machine').every((e) => e.equipment === 'machine')).toBe(true);
  });
  it('suggests substitutes for the same muscle with available equipment', () => {
    const bench = EXERCISES.find((e) => e.id === 'bench-press-barbell')!;
    const home = substitutes(bench, EXERCISES, EQUIPMENT_BY_SETUP.minimal);
    expect(home.length).toBeGreaterThan(0);
    expect(home.every((e) => e.primary === 'chest' && EQUIPMENT_BY_SETUP.minimal.includes(e.equipment))).toBe(true);
    expect(substitutes(bench, EXERCISES, EQUIPMENT_BY_SETUP.commercial)[0]?.id).not.toBe('bench-press-barbell');
  });
});
