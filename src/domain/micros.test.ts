import { microAmount, microDay, referenceIntakes } from './micros';
import { scaleNutrients, sumNutrients, type Nutrients } from './nutrition';

describe('reference intakes', () => {
  it('uses adult values by sex and age', () => {
    const man = referenceIntakes('male', 35);
    const woman = referenceIntakes('female', 35);
    expect(man.ironMg.amount).toBe(8);
    expect(woman.ironMg.amount).toBe(18);
    expect(referenceIntakes('female', 55).ironMg.amount).toBe(8);
    expect(man.magnesiumMg.amount).toBe(420);
    expect(referenceIntakes('male', 25).magnesiumMg.amount).toBe(400);
    expect(woman.calciumMg.amount).toBe(1000);
    expect(referenceIntakes('female', 51).calciumMg.amount).toBe(1200);
    expect(referenceIntakes('male', 75).vitDMcg.amount).toBe(20);
    expect(man.potassiumMg).toEqual({ amount: 3400, kind: 'AI' });
  });

  it('uses the higher value when sex is not given, and 19–50 values when age is unknown', () => {
    const r = referenceIntakes('unspecified', null);
    expect(r.ironMg.amount).toBe(18);
    expect(r.vitCMg.amount).toBe(90);
    expect(r.calciumMg.amount).toBe(1000);
  });
});

describe('microDay', () => {
  it('adds known values, counts coverage, and treats missing as 0', () => {
    const entries: Nutrients[] = [
      { kcal: 100, proteinG: 1, carbsG: 1, fatG: 1, vitCMg: 45, ironMg: 2 },
      { kcal: 100, proteinG: 1, carbsG: 1, fatG: 1, vitCMg: 30 },
      { kcal: 100, proteinG: 1, carbsG: 1, fatG: 1 },
    ];
    const d = microDay(entries, referenceIntakes('male', 35));
    const c = d.rows.find((r) => r.key === 'vitCMg')!;
    expect(c.total).toBe(75);
    expect(c.known).toBe(2);
    expect(c.share).toBeCloseTo(75 / 90);
    expect(d.rows.find((r) => r.key === 'zincMg')!.known).toBe(0);
    expect(d.withAny).toBe(2);
    expect(d.entries).toBe(3);
  });
});

describe('micros flow through scaling and sums', () => {
  it('scales micros and keeps them unknown when absent', () => {
    const n = scaleNutrients({ nutrients: { kcal: 89, proteinG: 1.1, carbsG: 22.8, fatG: 0.3, potassiumMg: 358 }, baseAmount: 100 }, 118, 1);
    expect(n.potassiumMg).toBe(422.4);
    expect(n.vitCMg).toBeUndefined();
    const s = sumNutrients([n, { kcal: 1, proteinG: 0, carbsG: 0, fatG: 0 }]);
    expect(s.potassiumMg).toBe(422.4);
    expect(s.vitCMg).toBeUndefined();
  });

  it('formats amounts', () => {
    expect(microAmount(1234.4)).toBe('1,234');
    expect(microAmount(2.44)).toBe('2.4');
  });
});
