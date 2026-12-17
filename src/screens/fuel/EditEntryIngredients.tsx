import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Sheet } from '../../components/Sheet';
import { NumberInput } from '../../components/NumberInput';
import { db, type DiaryEntry } from '../../data/db';
import { setEntryIngredients } from '../../data/fuel';
import { ingredientsForEntry, scaleIngredient, sumNutrients, type Ingredient } from '../../domain/nutrition';

const isWeight = (label: string) => /^(g|ml|g cooked|oz|fl oz)$/.test(label);

/**
 * v0.9l: change the ingredients of one logged recipe (how much of each, or leave one out).
 * Only this diary entry changes; the saved recipe stays as it is.
 */
export function EditEntryIngredients({ entry, onClose }: { entry: DiaryEntry | null; onClose: () => void }) {
  const recipeId = entry?.foodId.startsWith('recipe-') ? entry.foodId.slice(7) : undefined;
  const recipe = useLiveQuery(() => (recipeId ? db.recipes.get(recipeId) : undefined), [recipeId]);
  const [items, setItems] = useState<Ingredient[]>([]);
  const [amounts, setAmounts] = useState<(number | undefined)[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!entry) return;
    const list = ingredientsForEntry(entry, recipe);
    setItems(list);
    setAmounts(list.map((i) => i.quantity));
  }, [entry, recipe]);

  const edited = items.map((ing, i) => scaleIngredient(ing, amounts[i] ?? 0));
  const total = sumNutrients(edited.filter((i) => i.quantity > 0).map((i) => i.nutrients));
  const kept = edited.filter((i) => i.quantity > 0).length;

  return (
    <Sheet open={entry !== null} title={`Edit ${entry?.foodName ?? 'recipe'}`} onClose={onClose}>
      {entry && (
        <div className="stack" style={{ gap: 12 }}>
          {items.length === 0 ? (
            <p className="small muted">This recipe is no longer saved, so its ingredients can't be shown. You can still change the amount you ate.</p>
          ) : (
            <>
              <p className="small muted">Change how much of each ingredient you had, or set one to 0 to leave it out. Only this entry changes; the saved recipe stays the same.</p>
              <ul className="list" aria-label="Ingredients you had">
                {items.map((ing, i) => (
                  <li key={i} className="row" style={{ gap: 10, padding: '8px 0' }}>
                    <span className="spacer">
                      <span style={{ display: 'block', fontWeight: 500 }}>{ing.foodName}</span>
                      <span className="xsmall muted tabular">{Math.round(edited[i]!.nutrients.kcal)} kcal</span>
                    </span>
                    <NumberInput
                      className="input"
                      style={{ width: 88 }}
                      value={amounts[i]}
                      onValue={(v) => setAmounts((xs) => xs.map((x, j) => (j === i ? v : x)))}
                      aria-label={`Amount of ${ing.foodName}`}
                    />
                    <span className="small muted" style={{ minWidth: 64 }}>{isWeight(ing.servingLabel) ? ing.servingLabel : `× ${ing.servingLabel}`}</span>
                  </li>
                ))}
              </ul>
              <p className="row small" role="status">
                <span className="spacer muted">This entry</span>
                <span className="tabular"><b>{Math.round(total.kcal)}</b> kcal · P {Math.round(total.proteinG)} · C {Math.round(total.carbsG)} · F {Math.round(total.fatG)}</span>
              </p>
              <button
                type="button"
                className="btn btn-block"
                disabled={busy || kept === 0}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await setEntryIngredients(entry, edited);
                    onClose();
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Save changes
              </button>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}
