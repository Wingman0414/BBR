/**
 * "What fits?": suggests amounts of your own foods and recipes that fit what is left of today's targets.
 * Framework-free. Suggestions only use numbers from your food data, so they are estimates, and nothing is
 * logged until you choose it.
 */
import { scaleNutrients, type Food, type Nutrients } from './nutrition';

export interface Remaining {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface Fit {
  food: Food;
  servingIndex: number;
  quantity: number;
  nutrients: Nutrients;
  /** Share of the remaining calories this uses, 0–1. */
  kcalShare: number;
  /** Share of the remaining protein this covers, 0–1 (1 when no protein is left to get). */
  proteinShare: number;
  score: number;
}

/** Below this many calories left, nothing is suggested. */
export const MIN_KCAL_LEFT = 120;
const QUANTITIES = [0.5, 1, 1.5, 2, 3];

export function remainingFrom(target: Remaining, eaten: Nutrients): Remaining {
  return {
    kcal: Math.round(target.kcal - eaten.kcal),
    proteinG: Math.round(target.proteinG - eaten.proteinG),
    carbsG: Math.round(target.carbsG - eaten.carbsG),
    fatG: Math.round(target.fatG - eaten.fatG),
  };
}

/** The serving to suggest in: the first labelled serving, or 100 g for foods only measured by weight. */
function servingFor(food: Food): { index: number; scale: number } | null {
  const i = food.servings.findIndex((s) => !/^(g|ml|g cooked)$/.test(s.label));
  if (i >= 0) return { index: i, scale: 1 };
  const g = food.servings.findIndex((s) => s.amount === 1);
  return g >= 0 ? { index: g, scale: 100 } : null;
}

/**
 * Ranks foods by how well an amount of them fills the gap: using most of the calories left without going
 * over, covering the protein still needed, and not overshooting carbs or fat. Each food appears once,
 * at its best amount.
 */
export function findFits(foods: Food[], left: Remaining, limit = 8): Fit[] {
  if (left.kcal < MIN_KCAL_LEFT) return [];
  const out: Fit[] = [];
  for (const food of foods) {
    const s = servingFor(food);
    if (!s) continue;
    const serving = food.servings[s.index]!;
    let best: Fit | null = null;
    for (const q of QUANTITIES) {
      const quantity = q * s.scale;
      const n = scaleNutrients(food, serving.amount, quantity);
      if (n.kcal <= 0 || n.kcal > left.kcal * 1.03) continue; // never past the calories left
      const kcalShare = n.kcal / left.kcal;
      const proteinShare = left.proteinG > 0 ? Math.min(1, n.proteinG / left.proteinG) : 1;
      const over = (have: number, room: number) => Math.max(0, have - Math.max(room, 0) - 5) / 50;
      const score = 0.45 * kcalShare + (left.proteinG > 10 ? 0.45 : 0.1) * proteinShare - over(n.carbsG, left.carbsG) - over(n.fatG, left.fatG);
      if (!best || score > best.score) best = { food, servingIndex: s.index, quantity, nutrients: n, kcalShare, proteinShare, score };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
