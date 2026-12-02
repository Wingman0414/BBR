import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { loadUsda, searchUsda, type UsdaRow } from '../../data/usda';
import { NumberInput } from '../../components/NumberInput';
import { Sheet } from '../../components/Sheet';
import { searchFoods, SOURCE_LABEL, type Food, type Ingredient } from '../../domain/nutrition';
import { matchFood, parseRecipe, resolveAmount, toIngredient, type FoodMatch, type IngredientLine } from '../../domain/recipeImport';

const SKIP = 'skip';

interface Row {
  line: IngredientLine;
  match: FoodMatch;
  choice: string;
  servingIndex: number;
  qty: number | undefined;
  /** The amount was worked out from the line (false: the person enters it). */
  converted: boolean;
}

export interface PastedExtras {
  title?: string;
  portions?: number;
  steps?: string;
}

interface Props {
  open: boolean;
  /** The recipe's own food id, so a recipe never contains itself. */
  exclude: string;
  onClose: () => void;
  onAdd: (items: Ingredient[], extras: PastedExtras) => void;
}

const gramsAt = (f: Food) => Math.max(0, f.servings.findIndex((s) => s.amount === 1 && /^(?:g|ml)$/.test(s.label)));

function setUp(line: IngredientLine, match: FoodMatch, foodId?: string): Row {
  const food = match.foods.find((f) => f.id === foodId) ?? match.foods[0];
  // A line with no amount ("Salt and pepper, to taste") or no food found starts skipped.
  if (!food || (!foodId && !line.quantity)) return { line, match, choice: SKIP, servingIndex: 0, qty: undefined, converted: false };
  const a = resolveAmount(line, food);
  return a
    ? { line, match, choice: food.id, servingIndex: a.servingIndex, qty: a.quantity, converted: true }
    : { line, match, choice: food.id, servingIndex: gramsAt(food), qty: undefined, converted: false };
}

/** v0.9h: paste a recipe (ingredients, and optionally its name, portions and steps) and check the matches before adding. */
export function PasteRecipe({ open, exclude, onClose, onAdd }: Props) {
  const own = useLiveQuery(() => db.foods.toArray(), []);
  const [usda, setUsda] = useState<UsdaRow[] | null | undefined>(undefined);
  const [text, setText] = useState('');
  const [step, setStep] = useState<'paste' | 'review'>('paste');
  const [rows, setRows] = useState<Row[]>([]);
  const parsed = useMemo(() => parseRecipe(text), [text]);

  useEffect(() => {
    if (!open) return;
    let live = true;
    void loadUsda().then((r) => live && setUsda(r));
    return () => {
      live = false;
    };
  }, [open]);

  const search = (q: string): Food[] => {
    const mine = searchFoods((own ?? []).filter((f) => f.id !== exclude), q);
    const seen = new Set(mine.map((f) => f.id));
    return [...mine.slice(0, 5), ...(usda ? searchUsda(usda, q, 30).filter((f) => !seen.has(f.id)) : [])];
  };

  const close = () => {
    setStep('paste');
    setText('');
    setRows([]);
    onClose();
  };

  const review = () => {
    setRows(parsed.ingredients.map((line) => setUp(line, matchFood(line.name, search, 5, line.hint))));
    setStep('review');
  };

  const update = (i: number, change: (r: Row) => Row) => setRows((xs) => xs.map((r, j) => (j === i ? change(r) : r)));
  const foodOf = (r: Row) => r.match.foods.find((f) => f.id === r.choice);
  const ready = rows.filter((r) => r.choice !== SKIP && r.qty && r.qty > 0 && foodOf(r));

  const add = () => {
    const items = ready.map((r) => toIngredient(foodOf(r)!, { servingIndex: r.servingIndex, quantity: r.qty! })).filter((x): x is Ingredient => !!x);
    onAdd(items, { title: parsed.title, portions: parsed.portions, steps: parsed.steps });
    close();
  };

  const found = parsed.ingredients.length;
  return (
    <Sheet open={open} title={step === 'paste' ? 'Paste a recipe' : 'Check the ingredients'} onClose={close}>
      {step === 'paste' ? (
        <div className="stack" style={{ gap: 12 }}>
          <p className="small muted">Paste a recipe from a website, a note or a chat. BBR reads the ingredient lines, like "2 cups rice" or "500 g chicken breast", and you check each match. The recipe name, servings and steps are picked up too when they are there.</p>
          <label className="field">
            <span>Recipe</span>
            <textarea className="input" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Chicken and rice\nServes 4\n\nIngredients\n500 g chicken breast\n1 cup white rice\n1 tbsp olive oil'} />
          </label>
          {text.trim() && found === 0 && <p className="small" role="status">No ingredients found. Put each ingredient on its own line with its amount, like "1 cup rice".</p>}
          {usda === null && <p className="xsmall muted">The USDA food list is not available right now, so only your own foods can be matched.</p>}
          <button type="button" className="btn btn-block" disabled={found === 0 || usda === undefined} onClick={review}>
            {usda === undefined ? 'Loading foods…' : found > 0 ? `Read ${found} ingredient${found === 1 ? '' : 's'}` : 'Read recipe'}
          </button>
        </div>
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          <p className="small muted">Each line is matched to a food and an amount. Matches are a best guess, so check each one, especially lines marked Check. Use the raw or dry food, the way the recipe measures it.</p>
          <ul className="list paste-list">
            {rows.map((r, i) => {
              const food = foodOf(r);
              const ing = food && r.qty ? toIngredient(food, { servingIndex: r.servingIndex, quantity: r.qty }) : null;
              const check = r.choice !== SKIP && (r.match.confidence === 'guess' || !r.converted);
              return (
                <li key={i} className="stack" style={{ gap: 6, padding: '10px 0' }}>
                  <div className="row" style={{ alignItems: 'baseline' }}>
                    <b className="spacer">{r.line.raw}</b>
                    {check && <span className="tag tag-warning">Check</span>}
                  </div>
                  <select
                    className="input"
                    aria-label={`Food for ${r.line.raw}`}
                    value={r.choice}
                    onChange={(e) => {
                      const v = e.target.value;
                      update(i, (x) => (v === SKIP ? { ...x, choice: SKIP } : setUp(x.line, x.match, v)));
                    }}
                  >
                    {r.match.foods.map((f) => <option key={f.id} value={f.id}>{f.name} · {SOURCE_LABEL[f.source]}</option>)}
                    <option value={SKIP}>Skip this line</option>
                  </select>
                  {r.match.foods.length === 0 && <span className="xsmall muted">No matching food. Skip it, then add it with + Add ingredient (search, scan or create it).</span>}
                  {food && (
                    <>
                      <div className="row" style={{ alignItems: 'center' }}>
                        <NumberInput className="input" style={{ width: 96 }} value={r.qty} onValue={(v) => update(i, (x) => ({ ...x, qty: v }))} aria-label={`Amount for ${r.line.raw}`} />
                        <select className="input spacer" aria-label={`Unit for ${r.line.raw}`} value={r.servingIndex} onChange={(e) => update(i, (x) => ({ ...x, servingIndex: Number(e.target.value) }))}>
                          {food.servings.map((sv, k) => <option key={`${sv.label}-${k}`} value={k}>{sv.label}</option>)}
                        </select>
                        <span className="small muted tabular" style={{ minWidth: 64, textAlign: 'right' }}>{ing ? `${Math.round(ing.nutrients.kcal)} kcal` : ''}</span>
                      </div>
                      {!r.converted && !r.qty && <span className="xsmall" role="status">{r.line.quantity ? `BBR can't turn ${r.line.unit ?? 'this amount'} into this food's units. Enter the amount.` : 'No amount in this line. Enter one, or skip it.'}</span>}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {(parsed.title || parsed.portions || parsed.steps) && (
            <p className="xsmall muted">
              Also fills in, if still empty: {[parsed.title && `name "${parsed.title}"`, parsed.portions && `${parsed.portions} portions`, parsed.steps && 'steps in Notes'].filter(Boolean).join(', ')}.
            </p>
          )}
          <div className="row">
            <button type="button" className="btn btn-ghost" onClick={() => setStep('paste')}>Back</button>
            <button type="button" className="btn spacer" disabled={ready.length === 0} onClick={add}>
              {`Add ${ready.length} ingredient${ready.length === 1 ? '' : 's'}`}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
