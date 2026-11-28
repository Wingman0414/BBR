/**
 * Daily check-in and an explainable readiness estimate, framework-free.
 * The estimate only uses what the user entered. It is a guide for the day, not a medical assessment.
 */

export type Scale = 1 | 2 | 3 | 4 | 5;

export interface CheckInLike {
  day: string;
  sleepHours?: number;
  /** 1 poor … 5 great */
  sleepQuality?: Scale;
  /** 1 not sore … 5 very sore */
  soreness?: Scale;
  /** 1 drained … 5 full of energy */
  energy?: Scale;
  /** 1 calm … 5 very stressed */
  stress?: Scale;
}

export type Factor = 'sleepHours' | 'sleepQuality' | 'soreness' | 'energy' | 'stress';
export const FACTORS: Factor[] = ['sleepHours', 'sleepQuality', 'soreness', 'energy', 'stress'];
export const FACTOR_LABEL: Record<Factor, string> = { sleepHours: 'Sleep length', sleepQuality: 'Sleep quality', soreness: 'Soreness', energy: 'Energy', stress: 'Stress' };
/** How much each answer counts, out of 100. */
export const WEIGHT: Record<Factor, number> = { sleepHours: 25, sleepQuality: 20, soreness: 20, energy: 20, stress: 15 };
export const SCALE_WORDS: Record<Exclude<Factor, 'sleepHours'>, [string, string]> = {
  sleepQuality: ['Poor', 'Great'],
  soreness: ['Not sore', 'Very sore'],
  energy: ['Drained', 'Full of energy'],
  stress: ['Calm', 'Very stressed'],
};

/** At least this many answers are needed for an estimate. */
export const MIN_FACTORS = 3;

/** 0–100 for one answer, higher is better. */
export function factorScore(f: Factor, c: CheckInLike): number | null {
  const v = c[f];
  if (v === undefined || v === null) return null;
  switch (f) {
    case 'sleepHours': {
      const h = v as number;
      if (h <= 4) return 0;
      if (h < 7) return Math.round(((h - 4) / 3) * 80);
      if (h <= 10) return 100;
      return 90;
    }
    case 'sleepQuality':
    case 'energy':
      return ((v as number) - 1) * 25;
    case 'soreness':
    case 'stress':
      return (5 - (v as number)) * 25;
  }
}

export type Band = 'ready' | 'moderate' | 'low';
export const BAND_LABEL: Record<Band, string> = { ready: 'Ready', moderate: 'Moderate', low: 'Low' };
export const BAND_ADVICE: Record<Band, string> = {
  ready: 'Good day to train as planned.',
  moderate: 'Train, and let how the first sets feel guide you. Dropping a hard set or two is fine.',
  low: 'Consider a lighter session, mobility, a walk, or a rest day.',
};

export interface Readiness {
  /** Null when fewer than MIN_FACTORS answers were given. */
  score: number | null;
  band: Band | null;
  parts: { factor: Factor; score: number; weight: number }[];
  missing: Factor[];
  /** Difference from the user's own 28-day average, when there are at least 7 earlier estimates. */
  vsUsual: number | null;
  notes: string[];
}

const bandOf = (s: number): Band => (s >= 70 ? 'ready' : s >= 45 ? 'moderate' : 'low');

function rawScore(c: CheckInLike): { score: number | null; parts: Readiness['parts']; missing: Factor[] } {
  const parts: Readiness['parts'] = [];
  const missing: Factor[] = [];
  for (const f of FACTORS) {
    const s = factorScore(f, c);
    if (s === null) missing.push(f);
    else parts.push({ factor: f, score: s, weight: WEIGHT[f] });
  }
  if (parts.length < MIN_FACTORS) return { score: null, parts, missing };
  const total = parts.reduce((a, p) => a + p.weight, 0);
  return { score: Math.round(parts.reduce((a, p) => a + p.score * p.weight, 0) / total), parts, missing };
}

/** Readiness for `today`, compared with the user's own earlier check-ins. */
export function readiness(today: CheckInLike, history: CheckInLike[] = []): Readiness {
  const { score, parts, missing } = rawScore(today);
  const earlier = history
    .filter((h) => h.day < today.day && Date.parse(today.day) - Date.parse(h.day) <= 28 * 864e5)
    .map((h) => rawScore(h).score)
    .filter((s): s is number => s !== null);
  const vsUsual = score !== null && earlier.length >= 7 ? Math.round(score - earlier.reduce((a, b) => a + b, 0) / earlier.length) : null;

  const notes: string[] = [];
  if (today.sleepHours !== undefined && today.sleepHours < 5) notes.push('Under 5 hours of sleep. Heavy or technical lifts may feel harder today.');
  if (today.soreness === 5) notes.push('Very sore. Training other muscle groups or going lighter can help.');
  const recentLow = history
    .filter((h) => h.day < today.day && Date.parse(today.day) - Date.parse(h.day) <= 2 * 864e5)
    .map((h) => rawScore(h).score)
    .filter((s): s is number => s !== null && s < 45);
  if (score !== null && score < 45 && recentLow.length >= 2) {
    notes.push('Low three days running. An easier week may help; if you feel unwell, talk to a health professional.');
  }
  return { score, band: score === null ? null : bandOf(score), parts, missing, vsUsual, notes };
}
