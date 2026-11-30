import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { addEntry, recentFoods } from '../../data/fuel';
import { addPlanItem } from '../../data/kitchen';
import { useFoodSearch } from '../../data/useFoodSearch';
import { BarcodeSheet } from './BarcodeSheet';
import { localDay, dayLabel } from '../../domain/dates';
import { MEAL_LABEL, MEALS, scaleNutrients, SOURCE_LABEL, type Food, type Meal } from '../../domain/nutrition';
import { NumberInput } from '../../components/NumberInput';
import { Sheet } from '../../components/Sheet';
import { QuickAddSheet, SavedMealsList } from './SavedMeals';

const isMeal = (m: string | null): m is Meal => !!m && (MEALS as string[]).includes(m);

function FoodSheet({ food, meal: initialMeal, day, plan, start, onClose, onAdded }: { food: Food | null; meal: Meal; day: string; plan: boolean; start?: { serving: number; qty: number }; onClose: () => void; onAdded: (name: string, meal: Meal) => void }) {
  const [serving, setServing] = useState(start && food?.servings[start.serving] ? start.serving : 0);
  const [qty, setQty] = useState<number | undefined>(start && food?.servings[start.serving] ? start.qty : 1);
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const s = food?.servings[serving] ?? food?.servings[0];
  const preview = food && s && qty ? scaleNutrients(food, s.amount, qty) : null;
  return (
    <Sheet open={food !== null} title={food?.name ?? 'Food'} onClose={onClose}>
      {food && (
        <>
          <p className="small muted">
            <span className="tag" style={{ cursor: 'default' }}>{SOURCE_LABEL[food.source]}</span> {food.brand ?? ''}
          </p>
          <div className="row">
            <label className="field" style={{ width: 110 }}>
              <span>Amount</span>
              <NumberInput className="input" value={qty} onValue={setQty} aria-label="Amount" />
            </label>
            <label className="field spacer">
              <span>Serving</span>
              <select className="input" value={serving} onChange={(e) => { setServing(Number(e.target.value)); if (food.servings[Number(e.target.value)]?.amount === 1 && food.baseUnit !== 'serving') setQty(100); }}>
                {food.servings.map((sv, i) => <option key={sv.label} value={i}>{sv.label}</option>)}
              </select>
            </label>
          </div>
          {preview && (
            <div className="nutri-preview" aria-live="polite">
              <div><b className="num">{Math.round(preview.kcal)}</b><span className="xsmall muted">kcal</span></div>
              <div><b className="num">{preview.proteinG}</b><span className="xsmall muted">protein g</span></div>
              <div><b className="num">{preview.carbsG}</b><span className="xsmall muted">carbs g</span></div>
              <div><b className="num">{preview.fatG}</b><span className="xsmall muted">fat g</span></div>
            </div>
          )}
          <label className="field">
            <span>Meal</span>
            <select className="input" value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
              {MEALS.map((m) => <option key={m} value={m}>{MEAL_LABEL[m]}</option>)}
            </select>
          </label>
          <button
            type="button"
            className="btn btn-block"
            disabled={!qty || qty <= 0}
            onClick={async () => {
              if (plan) await addPlanItem(food, day, meal, serving, qty!);
              else await addEntry(food, day, meal, serving, qty!);
              onAdded(food.name, meal);
            }}
          >
            {plan ? `Plan for ${MEAL_LABEL[meal]}` : `Add to ${MEAL_LABEL[meal]}`}
          </button>
          {food.source === 'off' && <p className="xsmall muted">Data from Open Food Facts (ODbL). Check it against the label.</p>}
          {food.source === 'usda' && <p className="xsmall muted">Data from USDA FoodData Central.</p>}
        </>
      )}
    </Sheet>
  );
}

/** FD-02 */
export function AddFood() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const meal: Meal = isMeal(params.get('meal')) ? (params.get('meal') as Meal) : 'snacks';
  const day = params.get('day') ?? localDay();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'recent' | 'mine' | 'meals'>(params.get('tab') === 'meals' ? 'meals' : 'recent');
  const [quick, setQuick] = useState(false);
  const [picked, setPicked] = useState<Food | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const [scanning, setScanning] = useState(params.get('scan') === '1');
  const recent = useLiveQuery(() => recentFoods(), []);
  const all = useLiveQuery(() => db.foods.toArray(), []);
  const plan = params.get('to') === 'plan';
  const toQ = plan ? '&to=plan' : '';
  const back = plan ? `/fuel/plan?day=${day}` : `/fuel${day === localDay() ? '' : `?day=${day}`}`;
  const openFood = params.get('food');
  const startServing = Number(params.get('serving'));
  const startQty = Number(params.get('qty'));
  // A suggestion (e.g. from "What fits?") opens the food at that serving and amount; the user still confirms.
  const start = openFood && Number.isInteger(startServing) && startServing >= 0 && startQty > 0 ? { serving: startServing, qty: startQty } : undefined;
  useEffect(() => {
    if (openFood) void db.foods.get(openFood).then((f) => f && setPicked(f));
  }, [openFood]);

  const search = useFoodSearch(q);
  const results = useMemo(() => {
    if (q.trim()) return search.results;
    return tab === 'recent' ? (recent ?? []) : (all ?? []).filter((f) => f.source === 'custom' || f.source === 'recipe').sort((a, b) => a.name.localeCompare(b.name));
  }, [q, tab, all, recent, search.results]);

  return (
    <div className="stack" style={{ gap: 12, maxWidth: 720 }}>
      <div className="row">
        <h2 className="spacer" style={{ fontSize: '1.125rem' }}>{plan ? 'Plan' : 'Add to'} {MEAL_LABEL[meal]} · {dayLabel(day)}</h2>
        <Link to={back} className="btn">Done</Link>
      </div>
      <input className="input" type="search" placeholder="Search foods, e.g. banana or chicken breast" aria-label="Search foods" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      <div className="row add-actions" style={{ flexWrap: 'wrap' }}>
        <Link to={`/fuel/foods/new?meal=${meal}&day=${day}${toQ}`} className="btn btn-ghost spacer">+ Create food</Link>
        <button type="button" className="btn btn-ghost spacer" onClick={() => setScanning(true)}>Scan barcode</button>
        {!plan && <button type="button" className="btn btn-ghost spacer" onClick={() => setQuick(true)}>Quick add</button>}
      </div>
      {!q && (
        <div className="segmented" role="group" aria-label="Food list">
          <button type="button" aria-pressed={tab === 'recent'} onClick={() => setTab('recent')}>Recent</button>
          <button type="button" aria-pressed={tab === 'mine'} onClick={() => setTab('mine')}>My foods and recipes</button>
          {!plan && <button type="button" aria-pressed={tab === 'meals'} onClick={() => setTab('meals')}>Meals</button>}
        </div>
      )}
      <div role="status" aria-live="polite" className="small" style={{ color: 'var(--accent)', minHeight: '1.25em' }}>
        {added.length > 0 ? `${plan ? 'Planned' : 'Added'} ${added[added.length - 1]}` : ''}
      </div>
      <section className="card">
        {!q && tab === 'meals' ? (
          <SavedMealsList day={day} meal={meal} onLogged={(t) => { setAdded((a) => [...a, t]); if (params.get('once')) navigate(back); }} />
        ) : results.length === 0 ? (
          <p className="small muted">
            {q
              ? search.usdaStatus === 'unavailable'
                ? 'No matches in your foods, and the USDA list could not be loaded. Create the food from its label instead.'
                : 'No matches. Try fewer words, or create the food from its label.'
              : tab === 'recent'
                ? 'Foods you log show up here. Search above, scan a barcode, or create a food from its label.'
                : 'No foods or recipes of your own yet.'}
          </p>
        ) : (
          <ul className="list">
            {results.map((f) => {
              const first = f.servings[0];
              const n = first ? scaleNutrients(f, first.amount, 1) : f.nutrients;
              return (
                <li key={f.id}>
                  <button type="button" className="list-row" onClick={() => setPicked(f)}>
                    <span className="spacer">
                      <span style={{ display: 'block', fontWeight: 500 }}>{f.name}</span>
                      <span className="small muted">{[f.brand, first?.label, SOURCE_LABEL[f.source]].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span className="tabular small">{Math.round(n.kcal)} kcal</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <QuickAddSheet
        open={quick}
        day={day}
        meal={meal}
        onClose={() => setQuick(false)}
        onAdded={(t) => { setQuick(false); setAdded((a) => [...a, t]); }}
      />
      <BarcodeSheet
        open={scanning}
        createQuery={`meal=${meal}&day=${day}${toQ}`}
        onClose={() => setScanning(false)}
        onFound={(f) => {
          setScanning(false);
          setPicked(f);
        }}
      />
      <FoodSheet
        key={picked?.id ?? 'none'}
        food={picked}
        meal={meal}
        day={day}
        plan={plan}
        start={picked?.id === openFood ? start : undefined}
        onClose={() => setPicked(null)}
        onAdded={(name, m) => {
          setPicked(null);
          setAdded((a) => [...a, `${name} to ${MEAL_LABEL[m]}`]);
          if (params.get('once')) navigate(back);
        }}
      />
    </div>
  );
}
