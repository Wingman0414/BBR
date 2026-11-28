import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { useProfile } from '../../data/hooks';
import { addGroceryExtra, deleteGroceryExtra, resetGroceryWeek, setGroceryChecked, toggleGroceryExtra } from '../../data/kitchen';
import { localDay } from '../../domain/dates';
import { groceryAmountText, groceryFromPlan, groceryText, weekOf, weekStart } from '../../domain/kitchen';
import type { Food, Recipe } from '../../domain/nutrition';

const monthDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** FD-09 grocery list */
export function Grocery() {
  const [params] = useSearchParams();
  const week = weekStart(params.get('week') ?? localDay());
  const days = weekOf(week);
  const profile = useProfile();
  const [wholeBatches, setWholeBatches] = useState(true);
  const [newItem, setNewItem] = useState('');
  const [status, setStatus] = useState('');
  const data = useLiveQuery(async () => {
    const items = await db.plan.where('day').anyOf(days).toArray();
    const recipes = await db.recipes.toArray();
    const recipeMap = new Map<string, Recipe>(recipes.map((r) => [r.id, r]));
    const ids = new Set(items.map((i) => i.foodId));
    for (const r of recipes) for (const ing of r.ingredients) ids.add(ing.foodId);
    const foods = (await db.foods.bulkGet([...ids])).filter((f): f is Food => !!f);
    const checks = new Set((await db.groceryChecks.where('week').equals(week).toArray()).map((c) => c.key));
    const extras = await db.groceryExtras.where('week').equals(week).sortBy('at');
    return { items, recipeMap, foodMap: new Map(foods.map((f) => [f.id, f])), checks, extras };
  }, [week]);

  if (!data) return null;
  const imperial = profile?.units === 'imperial';
  const result = groceryFromPlan(data.items, data.recipeMap, data.foodMap, { wholeBatches });
  const isChecked = (key: string) => data.checks.has(`${week}|${key}`);
  const left = result.lines.filter((l) => !isChecked(l.key)).length + data.extras.filter((e) => !e.checked).length;

  const copy = async () => {
    const text = groceryText(`Groceries, week of ${monthDay(week)}`, [
      ...result.lines.map((l) => ({ name: l.name, amount: groceryAmountText(l, imperial), checked: isChecked(l.key) })),
      ...data.extras.map((e) => ({ name: e.name, amount: '', checked: e.checked })),
    ]);
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied the items still to buy.');
    } catch {
      setStatus('Copying is not available in this browser.');
    }
  };

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <h2 className="spacer" style={{ fontSize: '1.125rem' }}>Grocery list · {monthDay(days[0]!)} – {monthDay(days[6]!)}</h2>
        <Link to={`/fuel/plan?day=${days[0]! <= localDay() && localDay() <= days[6]! ? localDay() : days[0]!}`} className="btn btn-ghost">Back to plan</Link>
      </div>

      {data.items.length === 0 && data.extras.length === 0 ? (
        <section className="card stack">
          <p className="small muted">Nothing planned this week yet. Plan meals and recipes, and their ingredients show up here. You can also add your own items below.</p>
        </section>
      ) : (
        <p className="small muted" aria-live="polite">{left} {left === 1 ? 'item' : 'items'} to buy.</p>
      )}

      {result.batches.length > 0 && (
        <section className="card stack" aria-labelledby="g-batches">
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <h3 id="g-batches" className="spacer" style={{ fontSize: '1rem' }}>Recipes to cook</h3>
            <div className="segmented" role="group" aria-label="Recipe amounts" style={{ minWidth: 220 }}>
              <button type="button" aria-pressed={wholeBatches} onClick={() => setWholeBatches(true)}>Whole batches</button>
              <button type="button" aria-pressed={!wholeBatches} onClick={() => setWholeBatches(false)}>Exact portions</button>
            </div>
          </div>
          <ul className="list">
            {result.batches.map((b) => (
              <li key={b.recipeId} className="list-row" style={{ cursor: 'default' }}>
                <span className="spacer">
                  <Link to={`/fuel/recipes/${b.recipeId}`} className="plain-link" style={{ fontWeight: 500 }}>{b.name}</Link>
                  <span className="small muted" style={{ display: 'block' }}>
                    {b.portionsPlanned} {b.portionsPlanned === 1 ? 'portion' : 'portions'} planned
                  </span>
                </span>
                <span className="small tabular">{wholeBatches ? `${b.batches} ${b.batches === 1 ? 'batch' : 'batches'}` : `${Math.round(b.batches * 100) / 100} of a batch`}</span>
              </li>
            ))}
          </ul>
          <p className="xsmall muted">Ingredient amounts come from your recipes (raw or dry weights as you entered them), not package sizes.</p>
        </section>
      )}

      {result.lines.length > 0 && (
        <section className="card" aria-labelledby="g-plan">
          <h3 id="g-plan" style={{ fontSize: '1rem' }}>From your plan</h3>
          <ul className="list">
            {result.lines.map((l) => {
              const checked = isChecked(l.key);
              return (
                <li key={l.key}>
                  <label className={`list-row grocery-row${checked ? ' is-checked' : ''}`}>
                    <input type="checkbox" checked={checked} onChange={(e) => void setGroceryChecked(week, l.key, e.target.checked)} />
                    <span className="spacer">
                      <span style={{ display: 'block', fontWeight: 500 }}>{l.name}</span>
                      {l.usedFor.some((u) => u !== l.name) && <span className="small muted">For {l.usedFor.join(', ')}</span>}
                    </span>
                    <span className="small tabular">{groceryAmountText(l, imperial)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {result.unresolved.length > 0 && (
        <div className="notice" role="note">
          <strong>Check</strong>
          <span className="small">Could not work out amounts for {result.unresolved.join(', ')}. The recipe may have changed how it is measured; open it and save it again, or re-plan it.</span>
        </div>
      )}

      <section className="card stack" aria-labelledby="g-extra">
        <h3 id="g-extra" style={{ fontSize: '1rem' }}>Your items</h3>
        {data.extras.length > 0 && (
          <ul className="list">
            {data.extras.map((e) => (
              <li key={e.id} className="row">
                <label className={`list-row grocery-row spacer${e.checked ? ' is-checked' : ''}`}>
                  <input type="checkbox" checked={e.checked} onChange={(ev) => void toggleGroceryExtra(e.id!, ev.target.checked)} />
                  <span className="spacer" style={{ fontWeight: 500 }}>{e.name}</span>
                </label>
                <button type="button" className="btn btn-ghost" aria-label={`Remove ${e.name}`} onClick={() => void deleteGroceryExtra(e.id!)}>Remove</button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="row"
          onSubmit={async (ev) => {
            ev.preventDefault();
            await addGroceryExtra(week, newItem);
            setNewItem('');
          }}
        >
          <input className="input spacer" aria-label="Add an item" placeholder="Add an item, e.g. paper towels" value={newItem} onChange={(e) => setNewItem(e.target.value)} />
          <button type="submit" className="btn" disabled={!newItem.trim()}>Add</button>
        </form>
      </section>

      <div role="status" aria-live="polite" className="small" style={{ color: 'var(--accent)', minHeight: '1.25em' }}>{status}</div>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="btn spacer" onClick={() => void copy()}>Copy list</button>
        <button type="button" className="btn btn-ghost spacer" onClick={() => void resetGroceryWeek(week)}>Untick all</button>
      </div>
    </div>
  );
}
