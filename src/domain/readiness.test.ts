import { factorScore, readiness, type CheckInLike } from './readiness';

const day = (d: string, c: Omit<CheckInLike, 'day'>): CheckInLike => ({ day: d, ...c });

describe('readiness', () => {
  it('scores each answer so higher is better', () => {
    expect(factorScore('sleepHours', { day: 'x', sleepHours: 8 })).toBe(100);
    expect(factorScore('sleepHours', { day: 'x', sleepHours: 5.5 })).toBe(40);
    expect(factorScore('sleepHours', { day: 'x', sleepHours: 3 })).toBe(0);
    expect(factorScore('soreness', { day: 'x', soreness: 1 })).toBe(100);
    expect(factorScore('energy', { day: 'x', energy: 1 })).toBe(0);
    expect(factorScore('stress', { day: 'x' })).toBeNull();
  });

  it('needs three answers and never guesses missing ones', () => {
    const r = readiness(day('2026-11-28', { sleepHours: 8, energy: 5 }));
    expect(r.score).toBeNull();
    expect(r.band).toBeNull();
    expect(r.missing).toEqual(['sleepQuality', 'soreness', 'stress']);

    const full = readiness(day('2026-11-28', { sleepHours: 8, sleepQuality: 4, soreness: 2, energy: 4, stress: 2 }));
    expect(full.score).toBe(81); // (100·25 + 75·20 + 75·20 + 75·20 + 75·15) / 100
    expect(full.band).toBe('ready');
  });

  it('flags short sleep, heavy soreness and several low days in a row', () => {
    const low = { sleepHours: 4.5, sleepQuality: 1, soreness: 5, energy: 1, stress: 5 } as const;
    const r = readiness(day('2026-11-28', low), [day('2026-11-26', low), day('2026-11-27', low)]);
    expect(r.band).toBe('low');
    expect(r.notes).toHaveLength(3);
    expect(r.notes[2]).toMatch(/health professional/);
  });

  it('compares with your own average once there are 7 earlier check-ins', () => {
    const usual = Array.from({ length: 7 }, (_, i) => day(`2026-11-${String(20 + i).padStart(2, '0')}`, { sleepHours: 7, sleepQuality: 3, soreness: 3, energy: 3, stress: 3 }));
    const r = readiness(day('2026-11-28', { sleepHours: 8, sleepQuality: 4, soreness: 2, energy: 4, stress: 2 }), usual);
    expect(r.vsUsual).toBe(18); // 81 today vs 62.5 usual (7 h sleep counts fully, the rest are 3 of 5)
    expect(readiness(day('2026-11-28', { sleepHours: 8, energy: 4, stress: 2 }), usual.slice(0, 6)).vsUsual).toBeNull();
  });
});
