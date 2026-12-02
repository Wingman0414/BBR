import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { MICRO_INFO, microAmount } from '../../domain/micros';
import { amountText, MICROS, type Nutrients } from '../../domain/nutrition';

/** Every known value times a factor; unknown values stay unknown. */
export function scaleAll(n: Nutrients, f: number): Nutrients {
  const out = { ...n };
  for (const k of Object.keys(out) as (keyof Nutrients)[]) if (typeof out[k] === 'number') out[k] = out[k]! * f;
  return out;
}

const fmt = (v: number) => (v >= 10 ? Math.round(v).toLocaleString('en-US') : String(Math.round(v * 10) / 10));

/**
 * Full nutrition for a set of foods (v0.8y): calories, macros with fiber, sugar and saturated fat,
 * sodium, and any vitamins and minerals the foods have data for. Lines no food has data for are left out.
 */
export function NutritionFacts({ items, label = 'Nutrition' }: { items: Nutrients[]; label?: string }) {
  const known = (k: keyof Nutrients) => items.some((n) => n[k] !== undefined);
  const sum = (k: keyof Nutrients) => items.reduce((a, n) => a + (n[k] ?? 0), 0);
  const rows: { name: string; value: string; sub?: boolean; strong?: boolean }[] = [
    { name: 'Calories', value: `${fmt(sum('kcal'))} kcal`, strong: true },
    { name: 'Protein', value: `${fmt(sum('proteinG'))} g`, strong: true },
    { name: 'Carbs', value: `${fmt(sum('carbsG'))} g`, strong: true },
  ];
  if (known('fiberG')) rows.push({ name: 'Fiber', value: `${fmt(sum('fiberG'))} g`, sub: true });
  if (known('sugarG')) rows.push({ name: 'Sugar', value: `${fmt(sum('sugarG'))} g`, sub: true });
  rows.push({ name: 'Fat', value: `${fmt(sum('fatG'))} g`, strong: true });
  if (known('satFatG')) rows.push({ name: 'Saturated fat', value: `${fmt(sum('satFatG'))} g`, sub: true });
  if (known('sodiumMg')) rows.push({ name: 'Sodium', value: `${Math.round(sum('sodiumMg')).toLocaleString('en-US')} mg` });
  const micros = MICROS.filter((k) => known(k));
  return (
    <section className="nutri-facts" aria-label={label}>
      <table className="small">
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className={r.sub ? 'sub' : undefined}>
              <th scope="row">{r.strong ? <b>{r.name}</b> : r.name}</th>
              <td className="tabular">{r.value}</td>
            </tr>
          ))}
          {micros.map((k) => (
            <tr key={k} className="micro">
              <th scope="row">{MICRO_INFO[k].label}</th>
              <td className="tabular">{microAmount(sum(k))} {MICRO_INFO[k].unit}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {micros.length === 0 && <p className="xsmall muted">No vitamin or mineral data for these foods.</p>}
    </section>
  );
}

/** A recipe's ingredients, scaled to the amount in a meal (v0.8y). Shows nothing for foods that aren't your recipes. */
export function RecipeIngredients({ foodId, kcal }: { foodId: string; kcal: number }) {
  const recipe = useLiveQuery(() => (foodId.startsWith('recipe-') ? db.recipes.get(foodId.slice(7)) : undefined), [foodId]);
  if (!recipe) return null;
  const batchKcal = recipe.ingredients.reduce((a, i) => a + i.nutrients.kcal, 0);
  const share = batchKcal > 0 ? kcal / batchKcal : 0;
  return (
    <div className="recipe-ings">
      <p className="xsmall muted">Ingredients in this amount ({Math.round(share * 100)}% of the batch, which makes {recipe.portions})</p>
      <ul className="list" aria-label={`Ingredients in ${recipe.name}`}>
        {recipe.ingredients.map((ing, i) => (
          <li key={i}>
            <details className="food-info">
              <summary className="row small">
                <span className="spacer">{ing.foodName} <span className="muted">· {amountText(Math.round(ing.quantity * share * 10) / 10, ing.servingLabel)}</span></span>
                <span className="tabular muted">{Math.round(ing.nutrients.kcal * share)}</span>
              </summary>
              <NutritionFacts items={[scaleAll(ing.nutrients, share)]} label={`Nutrition for ${ing.foodName}`} />
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
