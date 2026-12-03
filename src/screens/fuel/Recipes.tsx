import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { deleteRecipe, saveRecipe } from '../../data/fuel';
import { amountText, perPortion, recipeFoodId, recipeTotals, scaleNutrients, searchFoods, SOURCE_LABEL, splitSteps, type Food, type Ingredient, type Nutrients } from '../../domain/nutrition';
import { NumberInput } from '../../components/NumberInput';
import { Sheet } from '../../components/Sheet';
import { mealNow } from './FuelCard';
import { useFoodSearch } from '../../data/useFoodSearch';
import { BarcodeSheet } from './BarcodeSheet';
import { ScanIcon } from '../../components/Icons';
import { PasteRecipe } from './PasteRecipe';

function NutriLine({ n, label }: { n: Nutrients; label: string }) {
  return (
    <div className="nutri-line">
      <span className="small muted">{label}</span>
      <span className="tabular">
        <b>{Math.round(n.kcal).toLocaleString('en-US')}</b> kcal · P {Math.round(n.proteinG)} · C {Math.round(n.carbsG)} · F {Math.round(n.fatG)}
      </span>
    </div>
  );
}

/** FD-06 list */
export function Recipes() {
  const recipes = useLiveQuery(() => db.recipes.orderBy('name').toArray(), []);
  if (!recipes) return null;
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <Link to="/fuel/recipes/new" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>+ New recipe</Link>
      {recipes.length === 0 ? (
        <p className="muted">
          Meal prepping? Add what goes into the batch, say how many portions it makes, and BBR works out each portion. Weigh the cooked batch too if you want to log by grams.
        </p>
      ) : (
        <div className="routine-grid">
          {recipes.map((r) => {
            const p = perPortion(r);
            return (
              <article key={r.id} className="routine-card" aria-labelledby={`rec-${r.id}`}>
                <h3 id={`rec-${r.id}`} style={{ fontSize: '1.125rem' }}>
                  <Link to={`/fuel/recipes/${r.id}`} className="plain-link">{r.name}</Link>
                </h3>
                <p className="small muted clamp-2">{r.ingredients.map((i) => i.foodName).join(', ')}</p>
                <p className="small tabular">
                  {r.portions} portions · {Math.round(p.kcal)} kcal · {Math.round(p.proteinG)} g protein each
                </p>
                <Link className="btn btn-block" to={`/fuel/add?meal=${mealNow()}&food=${recipeFoodId(r.id)}`}>Log a portion</Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function IngredientPicker({ open, exclude, onClose, onAdd }: { open: boolean; exclude: string; onClose: () => void; onAdd: (i: Ingredient) => void }) {
  const foods = useLiveQuery(() => db.foods.toArray(), []);
  const [q, setQ] = useState('');
  const [scanning, setScanning] = useState(false);
  const search = useFoodSearch(q, exclude);
  const [food, setFood] = useState<Food | null>(null);
  const [serving, setServing] = useState(0);
  const [qty, setQty] = useState<number | undefined>(1);
  const list = useMemo(() => (q.trim() ? search.results : searchFoods((foods ?? []).filter((f) => f.id !== exclude), '')), [foods, q, exclude, search.results]);

  const choose = (f: Food) => {
    // For meal prep, grams are usually easiest when the food has them.
    const g = f.servings.findIndex((s) => s.amount === 1 && f.baseUnit !== 'serving');
    setFood(f);
    setServing(g >= 0 ? g : 0);
    setQty(g >= 0 ? 100 : 1);
  };
  const close = () => {
    setFood(null);
    setQ('');
    onClose();
  };
  const s = food?.servings[serving];
  const preview = food && s && qty ? scaleNutrients(food, s.amount, qty) : null;

  return (
    <>
    <BarcodeSheet
      open={open && scanning}
      createQuery="ingredient=1"
      onClose={() => setScanning(false)}
      onFound={async (f) => {
        // Keep a copy of a scanned product so it works offline and shows in search next time.
        if (!(await db.foods.get(f.id))) await db.foods.put({ ...f, updatedAt: Date.now() });
        setScanning(false);
        choose(f);
      }}
    />
    <Sheet open={open && !scanning} title={food ? food.name : 'Add ingredient'} onClose={close}>
      {!food ? (
        <>
          <input className="input" type="search" placeholder="Search foods, e.g. rice or olive oil" aria-label="Search ingredients" value={q} onChange={(e) => setQ(e.target.value)} />
          <div style={{ maxHeight: '50vh', overflowY: 'auto' }}>
            <ul className="list">
              {list.map((f) => (
                <li key={f.id}>
                  <button type="button" className="list-row" onClick={() => choose(f)}>
                    <span className="spacer">
                      <span style={{ display: 'block', fontWeight: 500 }}>{f.name}</span>
                      <span className="small muted">{[f.brand, f.servings[0]?.label, SOURCE_LABEL[f.source]].filter(Boolean).join(' · ')}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {list.length === 0 && <p className="small muted">No matching foods. Create the ingredient from its label.</p>}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-soft spacer" onClick={() => setScanning(true)}><ScanIcon width={18} height={18} /> Scan barcode</button>
            <Link to="/fuel/foods/new" className="btn btn-ghost spacer">+ Create a food</Link>
          </div>
        </>
      ) : (
        <>
          <div className="row">
            <label className="field" style={{ width: 110 }}>
              <span>Amount</span>
              <NumberInput className="input" value={qty} onValue={setQty} aria-label="Ingredient amount" />
            </label>
            <label className="field spacer">
              <span>Unit</span>
              <select className="input" value={serving} onChange={(e) => setServing(Number(e.target.value))}>
                {food.servings.map((sv, i) => <option key={sv.label} value={i}>{sv.label}</option>)}
              </select>
            </label>
          </div>
          {preview && <NutriLine n={preview} label="This amount" />}
          <p className="xsmall muted">Use the raw or dry weight, the way the label lists it.</p>
          <button
            type="button"
            className="btn btn-block"
            disabled={!qty || qty <= 0 || !s}
            onClick={() => {
              onAdd({ foodId: food.id, foodName: food.name, quantity: qty!, servingLabel: s!.label, servingAmount: s!.amount, nutrients: preview! });
              close();
            }}
          >
            Add ingredient
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setFood(null)}>Back to list</button>
        </>
      )}
    </Sheet>
    </>
  );
}

/** FD-07 recipe editor */
export function RecipeEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id || id === 'new';
  const [recipeId] = useState(() => (isNew ? crypto.randomUUID() : id));
  const [loaded, setLoaded] = useState(isNew);
  const [name, setName] = useState('');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [portions, setPortions] = useState<number | undefined>(4);
  const [cooked, setCooked] = useState<number | undefined>();
  const [notes, setNotes] = useState('');
  const [steps, setSteps] = useState('');
  const [picking, setPicking] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isNew) return;
    void db.recipes.get(id).then((r) => {
      if (r) {
        setName(r.name);
        setIngredients(r.ingredients);
        setPortions(r.portions);
        setCooked(r.cookedWeightG);
        setNotes(r.notes);
        setSteps((r.steps ?? []).join('\n'));
      }
      setLoaded(true);
    });
  }, [id, isNew]);

  const p = Math.max(1, Math.round(portions ?? 1));
  const total = recipeTotals({ ingredients });
  const each = perPortion({ ingredients, portions: p });

  const save = async (thenLog = false) => {
    if (!name.trim()) return setError('Give the recipe a name.');
    if (ingredients.length === 0) return setError('Add at least one ingredient.');
    if (!portions || portions < 1) return setError('A batch makes at least 1 portion.');
    await saveRecipe({ id: recipeId, name: name.trim(), ingredients, portions: p, cookedWeightG: cooked && cooked > 0 ? cooked : undefined, steps: splitSteps(steps), notes });
    navigate(thenLog ? `/fuel/add?meal=${mealNow()}&food=${recipeFoodId(recipeId)}` : `/fuel/recipes/${recipeId}`);
  };

  if (!loaded) return null;
  return (
    <div className="stack" style={{ gap: 14, maxWidth: 640 }}>
      <label className="field">
        <span>Recipe name</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Chicken, rice and broccoli" />
      </label>

      <section className="card stack" aria-labelledby="ing-h">
        <span className="card-label" id="ing-h">Ingredients for the whole batch</span>
        {ingredients.length > 0 && (
          <ul className="list">
            {ingredients.map((ing, i) => (
              <li key={`${ing.foodId}-${i}`} className="list-row" style={{ cursor: 'default' }}>
                <span className="spacer">
                  <span style={{ display: 'block', fontWeight: 500 }}>{ing.foodName}</span>
                  <span className="small muted">{amountText(ing.quantity, ing.servingLabel)} · {Math.round(ing.nutrients.kcal)} kcal</span>
                </span>
                <button type="button" className="icon-btn" aria-label={`Remove ${ing.foodName}`} onClick={() => setIngredients((xs) => xs.filter((_, j) => j !== i))}>✕</button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn btn-soft btn-block" onClick={() => setPicking(true)}>+ Add ingredient</button>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => setPasting(true)}>Paste a recipe</button>
      </section>

      <div className="row" style={{ alignItems: 'flex-end' }}>
        <label className="field spacer">
          <span>Makes how many portions?</span>
          <NumberInput className="input" value={portions} onValue={setPortions} decimals={0} aria-label="Portions" />
        </label>
        <label className="field spacer">
          <span>Cooked batch weight (g, optional)</span>
          <NumberInput className="input" value={cooked} onValue={setCooked} decimals={0} aria-label="Cooked batch weight in grams" />
        </label>
      </div>
      <p className="xsmall muted">
        Weigh the whole batch after cooking to log any amount in grams. Cooking changes weight (rice gains water, meat loses it), so the cooked total keeps the numbers right.
      </p>

      {ingredients.length > 0 && (
        <section className="card stack" aria-label="Recipe totals">
          <NutriLine n={total} label="Whole batch" />
          <NutriLine n={each} label={`Each of ${p} portions${cooked ? ` (${Math.round(cooked / p)} g)` : ''}`} />
          {cooked ? <NutriLine n={scaleNutrients({ nutrients: total, baseAmount: cooked }, 100, 1)} label="Per 100 g cooked" /> : null}
          <p className="xsmall muted">Calculated from your ingredients' labels; real portions vary a little.</p>
        </section>
      )}

      <label className="field">
        <span>Steps (optional)</span>
        <textarea className="input" rows={5} value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={'One step per line, for example:\nCook the rice.\nBrown the chicken in the oil.'} />
      </label>
      <p className="xsmall muted">Each line becomes a numbered step you can follow one at a time when you cook.</p>

      <label className="field">
        <span>Notes (optional)</span>
        <textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Oven temperature, container size, how long it keeps…" />
      </label>

      {error && <p role="alert" style={{ color: 'var(--critical)' }}>{error}</p>}
      <div className="row">
        <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
        <button type="button" className="btn spacer" onClick={() => void save()}>Save recipe</button>
      </div>
      <button type="button" className="btn btn-ghost btn-block" onClick={() => void save(true)}>Save and log a portion</button>
      {!isNew && <button type="button" className="btn btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmDelete(true)}>Delete recipe</button>}

      <PasteRecipe
        open={pasting}
        exclude={recipeFoodId(recipeId)}
        onClose={() => setPasting(false)}
        onAdd={(added, extras) => {
          // Pasted details fill only what is still empty, so a paste never overwrites your edits.
          if (extras.title) setName((n) => n || extras.title!.slice(0, 80));
          if (extras.portions && ingredients.length === 0) setPortions(extras.portions);
          if (extras.steps) setSteps((t) => t || extras.steps!);
          setIngredients((xs) => [...xs, ...added]);
          setError('');
        }}
      />
      <IngredientPicker open={picking} exclude={recipeFoodId(recipeId)} onClose={() => setPicking(false)} onAdd={(i) => setIngredients((xs) => [...xs, i])} />
      <Sheet open={confirmDelete} title="Delete this recipe?" onClose={() => setConfirmDelete(false)}>
        <p>Days you already logged keep their numbers.</p>
        <button type="button" className="btn btn-danger btn-block" onClick={async () => { await deleteRecipe(recipeId); navigate('/fuel/recipes'); }}>Delete recipe</button>
      </Sheet>
    </div>
  );
}
