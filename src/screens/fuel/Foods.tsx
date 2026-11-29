import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { db } from '../../data/db';
import { useCustomFoods } from '../../data/hooks';
import { deleteFood, saveFood } from '../../data/fuel';
import { foodFromLabel, macroMismatch, scaleNutrients, type Nutrients } from '../../domain/nutrition';
import { NumberInput } from '../../components/NumberInput';
import { Sheet } from '../../components/Sheet';

/** FD-04 list of the user's own foods */
export function Foods() {
  const foods = useCustomFoods();
  if (!foods) return null;
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <Link to="/fuel/foods/new" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>+ Create food</Link>
      {foods.length === 0 ? (
        <p className="muted">No foods of your own yet. Create one from a nutrition label, like your protein powder or a meal you make often.</p>
      ) : (
        <section className="card">
          <ul className="list">
            {foods.map((f) => {
              const s = f.servings[0];
              const n = s ? scaleNutrients(f, s.amount, 1) : f.nutrients;
              return (
                <li key={f.id}>
                  <Link to={`/fuel/foods/${f.id}`} className="list-row">
                    <span className="spacer">
                      <span style={{ display: 'block', fontWeight: 500 }}>{f.name}</span>
                      <span className="small muted">{[f.brand, s?.label].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span className="tabular small">{Math.round(n.kcal)} kcal</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

type Field = 'kcal' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG' | 'sugarG' | 'satFatG' | 'sodiumMg' | 'vitDMcg' | 'calciumMg' | 'ironMg' | 'potassiumMg';
const FIELDS: { key: Field; label: string; unit: string; required?: boolean }[] = [
  { key: 'kcal', label: 'Calories', unit: 'kcal', required: true },
  { key: 'proteinG', label: 'Protein', unit: 'g', required: true },
  { key: 'carbsG', label: 'Carbs', unit: 'g', required: true },
  { key: 'fatG', label: 'Fat', unit: 'g', required: true },
  { key: 'fiberG', label: 'Fiber', unit: 'g' },
  { key: 'sugarG', label: 'Sugar', unit: 'g' },
  { key: 'satFatG', label: 'Saturated fat', unit: 'g' },
  { key: 'sodiumMg', label: 'Sodium', unit: 'mg' },
];
/** The four a US label lists in amounts, under "More from the label". */
const LABEL_MICROS: { key: Field; label: string; unit: string }[] = [
  { key: 'vitDMcg', label: 'Vitamin D', unit: 'µg' },
  { key: 'calciumMg', label: 'Calcium', unit: 'mg' },
  { key: 'ironMg', label: 'Iron', unit: 'mg' },
  { key: 'potassiumMg', label: 'Potassium', unit: 'mg' },
];

/** FD-05 create or edit a food from its nutrition label */
export function FoodForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const isNew = !id || id === 'new';
  const [loaded, setLoaded] = useState(isNew);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [servingLabel, setServingLabel] = useState('1 serving');
  const [grams, setGrams] = useState<number | undefined>();
  const [values, setValues] = useState<Partial<Record<Field, number>>>({});
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (isNew) return;
    void db.foods.get(id).then((f) => {
      if (f) {
        const s = f.servings[0];
        setName(f.name);
        setBrand(f.brand ?? '');
        setServingLabel((s?.label ?? '1 serving').replace(/\s*\([\d.]+ g\)$/, ''));
        if (f.baseUnit === 'g' && s) setGrams(s.amount);
        setBarcode(f.barcode ?? '');
        setValues(scaleNutrients(f, s?.amount ?? f.baseAmount, 1));
      }
      setLoaded(true);
    });
  }, [id, isNew]);

  const meal = params.get('meal');
  const [barcode, setBarcode] = useState(params.get('barcode') ?? '');
  const day = params.get('day');
  const to = params.get('to') === 'plan' ? '&to=plan' : '';
  const done = () => navigate(meal ? `/fuel/add?meal=${meal}${day ? `&day=${day}` : ''}${to}` : '/fuel/foods');
  const required = FIELDS.filter((f) => f.required).every((f) => values[f.key] !== undefined);
  const mismatch = required ? macroMismatch({ kcal: values.kcal!, proteinG: values.proteinG!, carbsG: values.carbsG!, fatG: values.fatG! }) : null;

  const save = async () => {
    if (!name.trim()) return setError('Give the food a name.');
    if (!required) return setError('Calories, protein, carbs and fat are needed. Use 0 if the label says 0.');
    const perServing: Nutrients = { kcal: values.kcal!, proteinG: values.proteinG!, carbsG: values.carbsG!, fatG: values.fatG!, fiberG: values.fiberG, sugarG: values.sugarG, satFatG: values.satFatG, sodiumMg: values.sodiumMg };
    for (const f of LABEL_MICROS) if (values[f.key] !== undefined) perServing[f.key as keyof Nutrients] = values[f.key]!;
    await saveFood(foodFromLabel({ id: isNew ? `custom-${crypto.randomUUID()}` : id, name: name.trim(), brand: brand.trim() || undefined, barcode: barcode.trim() || undefined, servingLabel, servingGrams: grams, perServing }));
    done();
  };

  if (!loaded) return null;
  return (
    <div className="stack" style={{ gap: 14, maxWidth: 560 }}>
      <h2 style={{ fontSize: '1.125rem' }}>{isNew ? 'Create food' : 'Edit food'}</h2>
      <label className="field">
        <span>Name</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Whey protein, chocolate" />
      </label>
      <label className="field">
        <span>Brand (optional)</span>
        <input className="input" value={brand} onChange={(e) => setBrand(e.target.value)} />
      </label>
      <label className="field">
        <span>Barcode (optional)</span>
        <input className="input" inputMode="numeric" value={barcode} onChange={(e) => setBarcode(e.target.value.replace(/\D/g, ''))} />
      </label>
      <div className="row">
        <label className="field spacer">
          <span>Serving on the label</span>
          <input className="input" value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} placeholder="1 scoop" />
        </label>
        <label className="field" style={{ width: 130 }}>
          <span>Weight (g, optional)</span>
          <NumberInput className="input" value={grams} onValue={setGrams} aria-label="Serving weight in grams" />
        </label>
      </div>
      <p className="xsmall muted">Adding the weight lets you log by grams too. Enter values for one serving, as printed.</p>
      <div className="nutri-form">
        {FIELDS.map((f) => (
          <label key={f.key} className="field">
            <span>{f.label}{f.required ? '' : ' (optional)'}</span>
            <span className="input-unit">
              <NumberInput className="input" value={values[f.key]} onValue={(v) => setValues((x) => ({ ...x, [f.key]: v }))} aria-label={`${f.label} in ${f.unit}`} />
              <span aria-hidden="true">{f.unit}</span>
            </span>
          </label>
        ))}
      </div>
      <details className="more-label" open={LABEL_MICROS.some((f) => values[f.key] !== undefined) || undefined}>
        <summary className="small">More from the label (optional)</summary>
        <p className="xsmall muted">Use the amounts, not the % Daily Value. Leave blank if the label doesn't list them.</p>
        <div className="nutri-form">
          {LABEL_MICROS.map((f) => (
            <label key={f.key} className="field">
              <span>{f.label}</span>
              <span className="input-unit">
                <NumberInput className="input" value={values[f.key]} onValue={(v) => setValues((x) => ({ ...x, [f.key]: v }))} aria-label={`${f.label} in ${f.unit}`} />
                <span aria-hidden="true">{f.unit}</span>
              </span>
            </label>
          ))}
        </div>
      </details>
      {mismatch !== null && (
        <p className="notice small" role="status">
          Check the label: these macros add up to about {mismatch} kcal, not {values.kcal}. Labels round numbers, so small gaps are normal. You can still save.
        </p>
      )}
      {error && <p role="alert" style={{ color: 'var(--critical)' }}>{error}</p>}
      <div className="row">
        <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
        <button type="button" className="btn spacer" onClick={() => void save()}>Save food</button>
      </div>
      {!isNew && <button type="button" className="btn btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmDelete(true)}>Delete food</button>}
      <Sheet open={confirmDelete} title="Delete this food?" onClose={() => setConfirmDelete(false)}>
        <p>Days you already logged keep their numbers.</p>
        <button type="button" className="btn btn-danger btn-block" onClick={async () => { await deleteFood(id!); navigate('/fuel/foods'); }}>Delete food</button>
      </Sheet>
    </div>
  );
}
