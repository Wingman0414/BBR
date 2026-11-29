/**
 * Plate calculator: which plates to load on each side of a bar for a target weight.
 * Works in the user's units (kg or lb) so the plates are real plate sizes, not converted ones.
 * Assumes plates come in pairs and the same plates go on both sides.
 */
import type { UnitSystem } from './units';

export const PLATES: Record<UnitSystem, number[]> = {
  metric: [25, 20, 15, 10, 5, 2.5, 1.25],
  imperial: [45, 35, 25, 10, 5, 2.5],
};

export const BARS: Record<UnitSystem, number[]> = {
  metric: [20, 15, 10, 0],
  imperial: [45, 35, 15, 0],
};

export interface PlateLoad {
  /** Plates for one side, heaviest first. */
  perSide: number[];
  /** Bar plus plates on both sides. */
  total: number;
}

export interface PlateResult {
  /** The closest load at or under the target. */
  load: PlateLoad;
  /** The next load above the target, when the target can't be loaded exactly. */
  above?: PlateLoad;
  exact: boolean;
  /** Target lighter than the bar. */
  belowBar: boolean;
}

// Hundredths, so 1.25 and 2.5 add up without floating noise.
const c = (n: number) => Math.round(n * 100);

function greedy(perSideCenti: number, plates: number[]): number[] {
  const out: number[] = [];
  let left = perSideCenti;
  for (const p of plates) {
    const pc = c(p);
    while (pc > 0 && left >= pc) {
      out.push(p);
      left -= pc;
    }
  }
  return out;
}

const loadOf = (bar: number, perSide: number[]): PlateLoad => ({ perSide, total: (c(bar) + 2 * perSide.reduce((a, p) => a + c(p), 0)) / 100 });

/**
 * Plates per side for `target` on a `bar` (both in the user's units), from the `available` plate sizes.
 * Unlimited pairs of each available size are assumed.
 */
export function platesFor(target: number, bar: number, available: number[]): PlateResult {
  const plates = [...new Set(available)].filter((p) => p > 0).sort((a, b) => b - a);
  if (!Number.isFinite(target) || c(target) < c(bar)) {
    return { load: loadOf(bar, []), exact: c(target) === c(bar), belowBar: c(target) < c(bar) };
  }
  const perSide = Math.floor((c(target) - c(bar)) / 2);
  // Greedy is exact for the usual plate sets; check every reachable step up to the target to stay correct for odd sets.
  const reach = reachableUpTo(perSide + (plates.length ? c(plates[plates.length - 1]!) : 0), plates);
  let under = perSide;
  while (under > 0 && !reach.has(under)) under--;
  const load = loadOf(bar, reach.get(under) ?? []);
  const exact = c(load.total) === c(target);
  let above: PlateLoad | undefined;
  if (!exact) {
    let up = perSide + 1;
    const max = Math.max(...reach.keys());
    while (up <= max && !reach.has(up)) up++;
    if (reach.has(up)) above = loadOf(bar, reach.get(up)!);
  }
  return { load, above, exact, belowBar: false };
}

/** Every per-side amount (hundredths) reachable with the plates, mapped to the fewest-plates combination found greedily. */
function reachableUpTo(limitCenti: number, plates: number[]): Map<number, number[]> {
  const best = new Map<number, number[]>([[0, []]]);
  // Small dynamic programme over hundredths; per-side loads stay under a few hundred kg, so this is cheap.
  const step = plates.length ? gcdAll(plates.map(c)) : 1;
  for (let v = step; v <= limitCenti; v += step) {
    let pick: number[] | undefined;
    for (const p of plates) {
      const prev = best.get(v - c(p));
      if (prev && (!pick || prev.length + 1 < pick.length)) pick = [...prev, p];
    }
    if (pick) best.set(v, pick.sort((a, b) => b - a));
  }
  // Prefer the greedy split when it is just as short: it matches how people load a bar.
  for (const [v, combo] of best) {
    const g = greedy(v, plates);
    if (g.reduce((a, p) => a + c(p), 0) === v && g.length <= combo.length) best.set(v, g);
  }
  return best;
}

function gcdAll(ns: number[]): number {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  return ns.reduce((a, n) => gcd(a, n));
}

/** "2 × 20, 10, 2.5" style summary: counts repeated plates. */
export function describePlates(perSide: number[]): string {
  if (!perSide.length) return 'No plates';
  const out: string[] = [];
  for (let i = 0; i < perSide.length; ) {
    let j = i;
    while (perSide[j] === perSide[i]) j++;
    out.push(j - i > 1 ? `${j - i} × ${perSide[i]}` : String(perSide[i]));
    i = j;
  }
  return out.join(', ');
}
