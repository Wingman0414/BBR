import { parseCsv } from './csv';
import { checkInsCsv, diaryCsv, measurementsCsv, weightCsv, workoutsCsv } from './csvExport';

describe('CSV export', () => {
  it('writes one row per finished set, with kg and lb, quoting commas', () => {
    const start = new Date(2026, 6, 15, 9, 52).getTime();
    const csv = workoutsCsv(
      [{ name: 'Push, heavy', day: '2026-07-15', startedAt: start, finishedAt: start + 3600_000, notes: 'Good "day"', exercises: [{ exerciseId: 'bench', restSec: 90, sets: [{ type: 'warmup', weightKg: 60, reps: 8, done: true }, { type: 'normal', weightKg: 100, reps: 5, rpe: 8, done: true }, { type: 'normal', weightKg: 100, reps: 5, done: false }] }] }],
      () => 'Bench press (barbell)',
    );
    const rows = parseCsv(csv);
    expect(rows[0]!.slice(0, 8)).toEqual(['date', 'start_time', 'end_time', 'workout', 'exercise', 'set_number', 'set_type', 'weight_kg']);
    expect(rows).toHaveLength(3);
    expect(rows[2]).toEqual(['2026-07-15', '2026-07-15 09:52', '2026-07-15 10:52', 'Push, heavy', 'Bench press (barbell)', '2', 'normal', '100', '220.5', '5', '', '', '8', '', '', 'Good "day"']);
  });

  it('writes the food diary with macros and any vitamins and minerals', () => {
    const csv = diaryCsv([{ day: '2026-07-15', meal: 'lunch', foodName: 'Orange', source: 'usda', quantity: 1, servingLabel: '1 fruit (131 g)', nutrients: { kcal: 62, proteinG: 1.2, carbsG: 15.4, fatG: 0.2, vitCMg: 69.7 }, at: 1 }]);
    const [head, row] = parseCsv(csv);
    expect(head).toContain('vit_c_mg');
    expect(head).toContain('b12_mcg');
    expect(row![head!.indexOf('vit_c_mg')]).toBe('69.7');
    expect(row![head!.indexOf('fiber_g')]).toBe('');
  });

  it('writes weight, measurements and check-ins', () => {
    expect(parseCsv(weightCsv([{ day: '2026-07-02', kg: 80 }, { day: '2026-07-01', kg: 80.5, note: 'am' }]))).toEqual([
      ['date', 'weight_kg', 'weight_lb', 'note'], ['2026-07-01', '80.5', '177.5', 'am'], ['2026-07-02', '80', '176.4', ''],
    ]);
    expect(parseCsv(measurementsCsv([{ day: '2026-07-01', site: 'waist', cm: 84 }]))[1]).toEqual(['2026-07-01', 'waist', '84', '33.1']);
    expect(parseCsv(checkInsCsv([{ day: '2026-07-01', sleepHours: 7.5, energy: 4 }]))[1]).toEqual(['2026-07-01', '7.5', '', '', '4', '', '']);
  });
});
