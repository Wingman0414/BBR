import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { perPortion, recipeFoodId, scaledAmount, splitSteps, type Recipe } from '../../domain/nutrition';
import { mealNow } from './FuelCard';

const BATCHES = [0.5, 1, 2, 3];
const batchLabel = (t: number) => (t === 0.5 ? 'Half batch' : t === 1 ? '1 batch' : `${t} batches`);

/** Keeps the screen on while cooking, where the browser allows it. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on) return;
    type Lock = { release: () => Promise<void> };
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Lock> } };
    let lock: Lock | null = null;
    let live = true;
    void nav.wakeLock?.request('screen').then((l) => (live ? (lock = l) : void l.release())).catch(() => {});
    return () => {
      live = false;
      void lock?.release().catch(() => {});
    };
  }, [on]);
}

/** v0.9i: one step at a time, big and readable, with the ingredients first. */
function CookMode({ recipe, times, onClose }: { recipe: Recipe; times: number; onClose: () => void }) {
  const steps = splitSteps((recipe.steps ?? []).join('\n'));
  // Page 0 gathers the ingredients; pages 1..n are the steps.
  const [page, setPage] = useState(0);
  const [have, setHave] = useState<number[]>([]);
  useWakeLock(true);
  const last = page === steps.length;
  return (
    <section className="cook-mode card stack" aria-label={`Cooking ${recipe.name}`}>
      <div className="row">
        <span className="small muted spacer" aria-live="polite">{page === 0 ? 'Get ready' : `Step ${page} of ${steps.length}`}</span>
        <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
      </div>
      <div className="cook-progress" aria-hidden="true">
        {[0, ...steps.map((_, i) => i + 1)].map((p) => <span key={p} className={p <= page ? 'on' : ''} />)}
      </div>
      {page === 0 ? (
        <>
          <h2 className="cook-step">Gather the ingredients</h2>
          <ul className="list">
            {recipe.ingredients.map((ing, i) => (
              <li key={i}>
                <label className="list-row check-row">
                  <input type="checkbox" checked={have.includes(i)} onChange={() => setHave((xs) => (xs.includes(i) ? xs.filter((x) => x !== i) : [...xs, i]))} />
                  <span className="spacer">
                    <span style={{ display: 'block', fontWeight: 500 }}>{ing.foodName}</span>
                    <span className="small muted">{scaledAmount(ing, times)}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="cook-step">{steps[page - 1]}</p>
      )}
      <div className="row">
        <button type="button" className="btn btn-ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Back</button>
        {last ? (
          <button type="button" className="btn spacer" onClick={onClose}>Done</button>
        ) : (
          <button type="button" className="btn spacer" onClick={() => setPage((p) => p + 1)}>{page === 0 ? 'Start cooking' : 'Next step'}</button>
        )}
      </div>
    </section>
  );
}

/** v0.9i: a saved recipe to read and cook from: ingredients to tick off and numbered steps. */
export function RecipeView() {
  const { id = '' } = useParams();
  const recipe = useLiveQuery(() => db.recipes.get(id).then((r) => r ?? null), [id]);
  const [times, setTimes] = useState(1);
  const [have, setHave] = useState<number[]>([]);
  const [done, setDone] = useState<number[]>([]);
  const [cooking, setCooking] = useState(false);

  if (recipe === undefined) return null;
  if (recipe === null)
    return (
      <div className="stack" style={{ maxWidth: 640 }}>
        <p>This recipe was deleted.</p>
        <Link to="/fuel/recipes" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>Back to recipes</Link>
      </div>
    );

  const each = perPortion(recipe);
  // Steps saved before wrapped lines were joined are joined here too.
  const steps = splitSteps((recipe.steps ?? []).join('\n'));
  const toggle = (set: typeof setHave, i: number) => set((xs) => (xs.includes(i) ? xs.filter((x) => x !== i) : [...xs, i]));

  return (
    <div className="stack" style={{ gap: 14, maxWidth: 640 }}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="spacer">
          <h2 style={{ fontSize: '1.5rem' }}>{recipe.name}</h2>
          <p className="small muted tabular">
            Makes {recipe.portions} · {Math.round(each.kcal)} kcal · P {Math.round(each.proteinG)} · C {Math.round(each.carbsG)} · F {Math.round(each.fatG)} each
          </p>
        </div>
        <Link to={`/fuel/recipes/${recipe.id}/edit`} className="btn btn-ghost">Edit</Link>
      </div>

      {cooking ? (
        <CookMode recipe={recipe} times={times} onClose={() => setCooking(false)} />
      ) : (
        <div className="row recipe-actions" style={{ flexWrap: 'wrap' }}>
          {steps.length > 0 && <button type="button" className="btn spacer" onClick={() => setCooking(true)}>Cook step by step</button>}
          <Link className={`btn spacer ${steps.length > 0 ? 'btn-ghost' : ''}`} to={`/fuel/add?meal=${mealNow()}&food=${recipeFoodId(recipe.id)}`}>Log a portion</Link>
        </div>
      )}

      <section className="card stack" aria-labelledby="rv-ing">
        <div className="row">
          <span className="card-label spacer" id="rv-ing">Ingredients</span>
          <select className="input" style={{ width: 'auto' }} aria-label="Batch size" value={times} onChange={(e) => setTimes(Number(e.target.value))}>
            {BATCHES.map((t) => <option key={t} value={t}>{batchLabel(t)}</option>)}
          </select>
        </div>
        {times !== 1 && <p className="xsmall muted">Amounts are for {batchLabel(times).toLowerCase()}, which makes {Math.round(recipe.portions * times * 10) / 10} portions. Nutrition per portion stays the same.</p>}
        <ul className="list">
          {recipe.ingredients.map((ing, i) => (
            <li key={i}>
              <label className={`list-row check-row ${have.includes(i) ? 'checked' : ''}`}>
                <input type="checkbox" checked={have.includes(i)} onChange={() => toggle(setHave, i)} />
                <span className="spacer">
                  <span style={{ display: 'block', fontWeight: 500 }}>{ing.foodName}</span>
                  <span className="small muted">{scaledAmount(ing, times)}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="card stack" aria-labelledby="rv-steps">
        <span className="card-label" id="rv-steps">Steps</span>
        {steps.length > 0 ? (
          <ol className="recipe-steps">
            {steps.map((s, i) => (
              <li key={i} className={done.includes(i) ? 'done' : ''}>
                <button type="button" className="recipe-step-btn" aria-pressed={done.includes(i)} onClick={() => toggle(setDone, i)}>
                  <span className="step-num" aria-hidden="true">{done.includes(i) ? '✓' : i + 1}</span>
                  <span className="spacer">{s}</span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="small muted">
            No steps yet. <Link to={`/fuel/recipes/${recipe.id}/edit`}>Add the method</Link>, one step per line, to follow it here.
          </p>
        )}
      </section>

      {recipe.notes.trim() && (
        <section className="card stack" aria-labelledby="rv-notes">
          <span className="card-label" id="rv-notes">Notes</span>
          <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{recipe.notes}</p>
        </section>
      )}
    </div>
  );
}
