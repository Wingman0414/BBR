import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type DiaryEntry, type SavedMeal } from '../../data/db';
import { addQuickEntry, deleteSavedMeal, logSavedMeal, restoreSavedMeal, saveMeal } from '../../data/fuel';
import { amountText, MEAL_LABEL, MEALS, sumNutrients, type Meal } from '../../domain/nutrition';
import { NumberInput } from '../../components/NumberInput';
import { Sheet } from '../../components/Sheet';
import { NutritionFacts, RecipeIngredients } from './NutritionFacts';

/** Name a meal's foods and keep them to log again. */
export function SaveMealSheet({ entries, meal, onClose, onSaved }: { entries: DiaryEntry[] | null; meal: Meal; onClose: () => void; onSaved: (name: string) => void }) {
  const [name, setName] = useState('');
  const kcal = entries ? Math.round(sumNutrients(entries.map((e) => e.nutrients)).kcal) : 0;
  return (
    <Sheet open={entries !== null} title="Save as meal" onClose={onClose}>
      {entries && (
        <>
          <p className="small muted">{entries.length} {entries.length === 1 ? 'food' : 'foods'} from {MEAL_LABEL[meal]}, {kcal} kcal. Log them together in one tap from Add food › Meals.</p>
          <label className="field">
            <span>Meal name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={`For example: Usual ${MEAL_LABEL[meal].toLowerCase()}`} autoFocus />
          </label>
          <button
            type="button"
            className="btn btn-block"
            disabled={!name.trim()}
            onClick={async () => {
              await saveMeal(name, entries);
              onSaved(name.trim());
              setName('');
            }}
          >
            Save meal
          </button>
        </>
      )}
    </Sheet>
  );
}

/** FD-12 Saved meals list for Add food. */
export function SavedMealsList({ day, meal, onLogged }: { day: string; meal: Meal; onLogged: (text: string) => void }) {
  const meals = useLiveQuery(() => db.savedMeals.orderBy('name').toArray(), []);
  const [open, setOpen] = useState<SavedMeal | null>(null);
  const [skip, setSkip] = useState<number[]>([]);
  const [target, setTarget] = useState<Meal>(meal);
  const [removed, setRemoved] = useState<SavedMeal | null>(null);
  if (!meals) return null;
  const chosen = open ? open.items.map((_, i) => i).filter((i) => !skip.includes(i)) : [];
  const total = open ? sumNutrients(chosen.map((i) => open.items[i]!.nutrients)) : null;

  return (
    <>
      {removed && (
        <div role="status" className="row small" style={{ padding: '0 0 8px' }}>
          <span className="spacer">Deleted {removed.name}.</span>
          <button type="button" className="btn btn-ghost" onClick={async () => { await restoreSavedMeal(removed); setRemoved(null); }}>Undo</button>
        </div>
      )}
      {meals.length === 0 ? (
        <p className="small muted">No saved meals yet. In the Diary, use "Save as meal" under any meal you've logged to keep it here.</p>
      ) : (
        <ul className="list">
          {meals.map((m) => {
            const n = sumNutrients(m.items.map((i) => i.nutrients));
            return (
              <li key={m.id}>
                <button type="button" className="list-row" onClick={() => { setOpen(m); setSkip([]); setTarget(meal); }}>
                  <span className="spacer">
                    <span style={{ display: 'block', fontWeight: 500 }}>{m.name}</span>
                    <span className="small muted">{m.items.length} {m.items.length === 1 ? 'food' : 'foods'} · P {Math.round(n.proteinG)} · C {Math.round(n.carbsG)} · F {Math.round(n.fatG)}</span>
                  </span>
                  <span className="tabular small">{Math.round(n.kcal)} kcal</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Sheet open={open !== null} title={open?.name ?? 'Meal'} onClose={() => setOpen(null)}>
        {open && total && (
          <>
            <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 6 }} aria-label="Foods in this meal">
              {open.items.map((it, i) => (
                <li key={i}>
                  <label className="row small" style={{ gap: 10 }}>
                    <input type="checkbox" checked={!skip.includes(i)} onChange={(e) => setSkip((s) => (e.target.checked ? s.filter((x) => x !== i) : [...s, i]))} />
                    <span className="spacer">{it.foodName} <span className="muted">· {amountText(it.quantity, it.servingLabel)}</span></span>
                    <span className="tabular">{Math.round(it.nutrients.kcal)}</span>
                  </label>
                  <details className="food-info item-info">
                    <summary className="xsmall">Nutrition for {it.foodName}</summary>
                    <NutritionFacts items={[it.nutrients]} label={`Nutrition for ${it.foodName}`} />
                  </details>
                  <RecipeIngredients foodId={it.foodId} kcal={it.nutrients.kcal} />
                </li>
              ))}
            </ul>
            <NutritionFacts items={chosen.map((i) => open.items[i]!.nutrients)} label="Nutrition for this meal" />
            <label className="field">
              <span>Meal</span>
              <select className="input" value={target} onChange={(e) => setTarget(e.target.value as Meal)}>
                {MEALS.map((m) => <option key={m} value={m}>{MEAL_LABEL[m]}</option>)}
              </select>
            </label>
            <button
              type="button"
              className="btn btn-block"
              disabled={chosen.length === 0}
              onClick={async () => {
                await logSavedMeal(open, day, target, chosen);
                onLogged(`${open.name} to ${MEAL_LABEL[target]}`);
                setOpen(null);
              }}
            >
              Log {chosen.length === open.items.length ? 'meal' : `${chosen.length} of ${open.items.length}`} to {MEAL_LABEL[target]}
            </button>
            <button type="button" className="btn btn-ghost" onClick={async () => { setRemoved((await deleteSavedMeal(open.id)) ?? null); setOpen(null); }}>
              Delete saved meal
            </button>
          </>
        )}
      </Sheet>
    </>
  );
}

/** FD-13 Quick add: calories and optional macros without a food. */
export function QuickAddSheet({ open, day, meal: initial, onClose, onAdded }: { open: boolean; day: string; meal: Meal; onClose: () => void; onAdded: (text: string) => void }) {
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState<number | undefined>();
  const [p, setP] = useState<number | undefined>();
  const [c, setC] = useState<number | undefined>();
  const [f, setF] = useState<number | undefined>();
  const [meal, setMeal] = useState<Meal>(initial);
  const implied = (p ?? 0) * 4 + (c ?? 0) * 4 + (f ?? 0) * 9;
  return (
    <Sheet open={open} title="Quick add" onClose={onClose}>
      <p className="small muted">For when you know the numbers but not the food, like a restaurant meal. Only calories are needed.</p>
      <label className="field">
        <span>Name (optional)</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Quick add" />
      </label>
      <div className="nutri-form">
        <label className="field"><span>Calories</span><span className="input-unit"><NumberInput className="input" value={kcal} onValue={setKcal} aria-label="Quick add calories" /><span aria-hidden="true">kcal</span></span></label>
        <label className="field"><span>Protein (optional)</span><span className="input-unit"><NumberInput className="input" value={p} onValue={setP} aria-label="Quick add protein in g" /><span aria-hidden="true">g</span></span></label>
        <label className="field"><span>Carbs (optional)</span><span className="input-unit"><NumberInput className="input" value={c} onValue={setC} aria-label="Quick add carbs in g" /><span aria-hidden="true">g</span></span></label>
        <label className="field"><span>Fat (optional)</span><span className="input-unit"><NumberInput className="input" value={f} onValue={setF} aria-label="Quick add fat in g" /><span aria-hidden="true">g</span></span></label>
      </div>
      {kcal !== undefined && implied > kcal * 1.2 + 40 && (
        <p className="notice small" role="status">These macros add up to about {Math.round(implied)} kcal, more than {kcal}. You can still add it.</p>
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
        disabled={!kcal || kcal <= 0}
        onClick={async () => {
          await addQuickEntry(day, meal, { name, kcal: kcal!, proteinG: p, carbsG: c, fatG: f });
          onAdded(`${name.trim() || 'Quick add'} to ${MEAL_LABEL[meal]}`);
          setName(''); setKcal(undefined); setP(undefined); setC(undefined); setF(undefined);
        }}
      >
        Add to {MEAL_LABEL[meal]}
      </button>
    </Sheet>
  );
}
