/**
 * Vitamins and minerals against adult reference intakes. Framework-free.
 *
 * Reference values: U.S. National Academies Dietary Reference Intakes (RDA, or AI where no RDA exists),
 * as summarised by the NIH Office of Dietary Supplements fact sheets (ods.od.nih.gov). Public information.
 * They are population references for healthy adults, not personal requirements, and do not cover
 * pregnancy or breastfeeding. The app never diagnoses a deficiency.
 */
import { MICROS, type MicroKey, type Nutrients } from './nutrition';

export type RefSex = 'male' | 'female' | 'unspecified';

export const MICRO_INFO: Record<MicroKey, { label: string; unit: string }> = {
  potassiumMg: { label: 'Potassium', unit: 'mg' },
  calciumMg: { label: 'Calcium', unit: 'mg' },
  ironMg: { label: 'Iron', unit: 'mg' },
  magnesiumMg: { label: 'Magnesium', unit: 'mg' },
  zincMg: { label: 'Zinc', unit: 'mg' },
  vitAMcg: { label: 'Vitamin A', unit: 'µg' },
  vitCMg: { label: 'Vitamin C', unit: 'mg' },
  vitDMcg: { label: 'Vitamin D', unit: 'µg' },
  vitEMg: { label: 'Vitamin E', unit: 'mg' },
  vitKMcg: { label: 'Vitamin K', unit: 'µg' },
  b12Mcg: { label: 'Vitamin B12', unit: 'µg' },
  folateMcg: { label: 'Folate', unit: 'µg' },
};

export interface Reference {
  amount: number;
  kind: 'RDA' | 'AI';
}

/** Adult (19+) reference intake for one nutrient. Unknown age uses the 19–50 values. */
function refFor(k: MicroKey, sex: 'male' | 'female', age: number): Reference {
  const m = sex === 'male';
  switch (k) {
    case 'potassiumMg': return { amount: m ? 3400 : 2600, kind: 'AI' };
    case 'calciumMg': return { amount: (m ? age > 70 : age > 50) ? 1200 : 1000, kind: 'RDA' };
    case 'ironMg': return { amount: m || age > 50 ? 8 : 18, kind: 'RDA' };
    case 'magnesiumMg': return { amount: m ? (age > 30 ? 420 : 400) : age > 30 ? 320 : 310, kind: 'RDA' };
    case 'zincMg': return { amount: m ? 11 : 8, kind: 'RDA' };
    case 'vitAMcg': return { amount: m ? 900 : 700, kind: 'RDA' };
    case 'vitCMg': return { amount: m ? 90 : 75, kind: 'RDA' };
    case 'vitDMcg': return { amount: age > 70 ? 20 : 15, kind: 'RDA' };
    case 'vitEMg': return { amount: 15, kind: 'RDA' };
    case 'vitKMcg': return { amount: m ? 120 : 90, kind: 'AI' };
    case 'b12Mcg': return { amount: 2.4, kind: 'RDA' };
    case 'folateMcg': return { amount: 400, kind: 'RDA' };
  }
}

/** Reference intakes for an adult. With sex not given, the higher of the two values is used. */
export function referenceIntakes(sex: RefSex, age: number | null): Record<MicroKey, Reference> {
  const a = age !== null && age >= 19 ? age : 30;
  return Object.fromEntries(
    MICROS.map((k) => {
      if (sex !== 'unspecified') return [k, refFor(k, sex, a)];
      const x = refFor(k, 'male', a);
      const y = refFor(k, 'female', a);
      return [k, x.amount >= y.amount ? x : y];
    }),
  ) as Record<MicroKey, Reference>;
}

/** Chronic disease risk reduction intake for sodium (adults): aim to stay under this. */
export const SODIUM_LIMIT_MG = 2300;

export interface MicroRow {
  key: MicroKey;
  label: string;
  unit: string;
  total: number;
  ref: Reference;
  /** total / ref, 0 when nothing known. */
  share: number;
  /** How many of the day's entries had a value for this nutrient. */
  known: number;
}

export interface MicroDay {
  rows: MicroRow[];
  entries: number;
  /** Entries with at least one vitamin or mineral value. */
  withAny: number;
}

/** A day's vitamins and minerals. Foods without a value count as 0, so totals are a floor. */
export function microDay(entries: Nutrients[], refs: Record<MicroKey, Reference>): MicroDay {
  const rows = MICROS.map((k) => {
    let total = 0;
    let known = 0;
    for (const n of entries) {
      const v = n[k];
      if (v !== undefined) {
        total += v;
        known++;
      }
    }
    const ref = refs[k];
    const t = Math.round(total * 10) / 10;
    return { key: k, ...MICRO_INFO[k], total: t, ref, share: ref.amount > 0 ? t / ref.amount : 0, known };
  });
  const withAny = entries.filter((n) => MICROS.some((k) => n[k] !== undefined)).length;
  return { rows, entries: entries.length, withAny };
}

/** "1,234" for big numbers, one decimal under 10. */
export function microAmount(v: number): string {
  return v >= 10 ? Math.round(v).toLocaleString('en-US') : String(Math.round(v * 10) / 10);
}
