import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { recentFoods } from '../../data/fuel';
import { useDayType, useDiary, useProfile } from '../../data/hooks';
import { dayLabel, localDay } from '../../domain/dates';
import { findFits, MIN_KCAL_LEFT, remainingFrom } from '../../domain/mealFinder';
import { amountText, dayType, SOURCE_LABEL, sumNutrients, type Food } from '../../domain/nutrition';
import { mealNow } from './FuelCard';

/** FD-10 "What fits?": your foods and recipes that fit what is left today. */
export function Fits() {
  const [params] = useSearchParams();
  const day = params.get('day') ?? localDay();
  const profile = useProfile();
  const entries = useDiary(day);
  const dt = useDayType(day);
  const foods = useLiveQuery(async () => {
    const [own, recent] = await Promise.all([db.foods.where('source').anyOf('custom', 'recipe').toArray(), recentFoods(40)]);
    const seen = new Map<string, Food>();
    for (const f of [...own, ...recent]) seen.set(f.id, f);
    return [...seen.values()];
  }, []);
  if (!entries || !dt || !foods || profile === undefined) return null;
  const back = day === localDay() ? '/fuel' : `/fuel?day=${day}`;
  const t = profile?.targets ? (dayType(dt.override, dt.hasWorkout) === 'training' ? profile.targets.trainingDay : profile.targets.restDay) : undefined;

  const header = (
    <div className="row">
      <h2 className="spacer" style={{ fontSize: '1.125rem' }}>What fits? · {dayLabel(day)}</h2>
      <Link to={back} className="btn btn-ghost">Back</Link>
    </div>
  );
  if (!t) {
    return (
      <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
        {header}
        <p className="small muted">Set calorie and protein targets first, so there is something to fit. <Link to="/onboarding">Set targets</Link></p>
      </div>
    );
  }

  const left = remainingFrom(t, sumNutrients(entries.map((e) => e.nutrients)));
  const fits = findFits(foods, left);
  const meal = mealNow();

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      {header}
      <section className="card stack" aria-label="Left today">
        <span className="card-label">Left today</span>
        <p className="tabular">
          <b>{Math.max(0, left.kcal).toLocaleString('en-US')} kcal</b> · Protein {Math.max(0, left.proteinG)} g · Carbs {Math.max(0, left.carbsG)} g · Fat {Math.max(0, left.fatG)} g
        </p>
        <p className="xsmall muted">Suggestions come from your own foods, recipes and recently logged foods, using their label or database numbers, so they are estimates. Nothing is logged until you choose it.</p>
      </section>

      {left.kcal < MIN_KCAL_LEFT ? (
        <p className="small">
          {left.kcal < 0 ? "You're past today's calorie target, so there's nothing to add." : "You're about at today's target, so there's nothing to add."} That's fine; one day doesn't decide progress.
        </p>
      ) : fits.length === 0 ? (
        <p className="small muted">None of your foods fit what's left. Foods you create or log show up here next time.</p>
      ) : (
        <section className="card" aria-label="Suggestions">
          <ul className="list">
            {fits.map((f) => {
              const s = f.food.servings[f.servingIndex]!;
              return (
                <li key={f.food.id}>
                  <Link
                    className="list-row"
                    to={`/fuel/add?meal=${meal}&day=${day}&food=${encodeURIComponent(f.food.id)}&serving=${f.servingIndex}&qty=${f.quantity}&once=1`}
                    aria-label={`${f.food.name}, ${amountText(f.quantity, s.label)}, ${Math.round(f.nutrients.kcal)} kcal. Review and log`}
                  >
                    <span className="spacer">
                      <span style={{ display: 'block', fontWeight: 500 }}>{f.food.name}</span>
                      <span className="small muted">
                        {amountText(f.quantity, s.label)} · P {Math.round(f.nutrients.proteinG)} · C {Math.round(f.nutrients.carbsG)} · F {Math.round(f.nutrients.fatG)} · {SOURCE_LABEL[f.food.source]}
                      </span>
                      <span className="xsmall muted" style={{ display: 'block' }}>
                        Uses {Math.round(f.kcalShare * 100)}% of calories left{left.proteinG > 0 ? `, ${Math.round(f.proteinShare * 100)}% of protein left` : ''}
                      </span>
                    </span>
                    <span className="tabular">{Math.round(f.nutrients.kcal)}</span>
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
