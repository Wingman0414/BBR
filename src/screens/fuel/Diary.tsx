import { Ring } from '../../components/Ring';
import { ActionTiles } from '../../components/ActionTiles';
import { AppleIcon, BowlIcon, DropIcon, FuelIcon, GrainIcon, LeafIcon, MealIcon, PlanIcon, PlusIcon, ProteinIcon, ScanIcon, SunriseIcon } from '../../components/Icons';
import type { SVGProps, ComponentType } from 'react';
import { mealNow } from './FuelCard';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MIN_KCAL_LEFT } from '../../domain/mealFinder';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type DiaryEntry } from '../../data/db';
import { useDayType, useDiary, useProfile } from '../../data/hooks';
import { copyDay, deleteEntry, restoreEntry, setDayType, updateEntry } from '../../data/fuel';
import { logPlanned, unloggedItems } from '../../data/kitchen';
import { addDays, dayLabel, localDay } from '../../domain/dates';
import { amountText, convertAmount, dayType, unitOptions, type UnitOption, MEAL_LABEL, MEALS, SOURCE_LABEL, sumNutrients, totalsByMeal, type Meal } from '../../domain/nutrition';
import { NumberInput } from '../../components/NumberInput';
import { MicrosCard } from './Micros';
import { WaterCard } from './WaterCard';
import { SaveMealSheet } from './SavedMeals';
import { Sheet } from '../../components/Sheet';

export function MacroRow({ label, value, target, unit = 'g' }: { label: string; value: number; target?: number; unit?: string }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0;
  return (
    <div className="macro">
      <div className="row small">
        <span className="spacer">{label}</span>
        <span className="tabular">
          {Math.round(value)}
          {target ? ` / ${target}` : ''} {unit}
        </span>
        {target ? <span className="tabular macro-pct">{Math.round((value / target) * 100)}%</span> : null}
      </div>
      {target ? (
        <div className="bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.round(value)}>
          <span style={{ width: `${pct}%` }} />
        </div>
      ) : null}
    </div>
  );
}

/** A macro as a tile with its own icon and tint (v0.8s Fuel layout). */
export function MacroTile({ label, value, target, Icon, tint }: { label: string; value: number; target: number; Icon: ComponentType<SVGProps<SVGSVGElement>>; tint: string }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0;
  return (
    <div className={`macro-tile tint-${tint}`}>
      <span className="macro-ico"><Icon /></span>
      <div className="macro-body">
        <b>{label}</b>
        <span className="tabular small">{Math.round(value)} / {target} g</span>
        <div className="bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.round(value)}>
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}

const MEAL_LOOK: Record<Meal, { Icon: ComponentType<SVGProps<SVGSVGElement>>; tag: string; tint: string }> = {
  breakfast: { Icon: SunriseIcon, tag: 'Start your day right', tint: 'amber' },
  lunch: { Icon: BowlIcon, tag: 'Refuel and stay sharp', tint: 'green' },
  dinner: { Icon: FuelIcon, tag: 'Recover and rebuild', tint: 'cyan' },
  snacks: { Icon: AppleIcon, tag: 'Keep the momentum', tint: 'pink' },
};

/** FD-01 */
export function Diary() {
  const [params, setParams] = useSearchParams();
  const today = localDay();
  const day = params.get('day') ?? today;
  const go = (d: string) => setParams(d === today ? {} : { day: d }, { replace: true });
  const profile = useProfile();
  const entries = useDiary(day);
  const dt = useDayType(day);
  const planned = useLiveQuery(() => unloggedItems(day), [day]);
  const yesterdayCount = useLiveQuery(() => db.diary.where('day').equals(addDays(day, -1)).count(), [day]);
  const [editing, setEditing] = useState<DiaryEntry | null>(null);
  const [saving, setSaving] = useState<{ meal: Meal; entries: DiaryEntry[] } | null>(null);
  const [savedName, setSavedName] = useState('');
  const [qty, setQty] = useState<number | undefined>(1);
  const [meal, setMeal] = useState<Meal>('breakfast');
  const [unit, setUnit] = useState<UnitOption>({ label: '', amount: 1 });
  const editFood = useLiveQuery(() => (editing ? db.foods.get(editing.foodId) : undefined), [editing?.foodId]);
  const [undo, setUndo] = useState<DiaryEntry | null>(null);

  if (!entries || !dt) return null;
  const type = dayType(dt.override, dt.training);
  const target = profile?.targets ? (type === 'training' ? profile.targets.trainingDay : profile.targets.restDay) : undefined;
  const total = sumNutrients(entries.map((e) => e.nutrients));
  const byMeal = totalsByMeal(entries);
  const left = target ? target.kcal - Math.round(total.kcal) : undefined;

  const remove = async (id: number) => {
    const e = await deleteEntry(id);
    setEditing(null);
    if (e) {
      setUndo(e);
      window.setTimeout(() => setUndo((u) => (u === e ? null : u)), 8000);
    }
  };

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <nav className="day-nav" aria-label="Day">
        <button type="button" className="icon-btn" onClick={() => go(addDays(day, -1))} aria-label="Previous day">‹</button>
        <h2 className="spacer" style={{ textAlign: 'center', fontSize: '1.125rem' }} aria-live="polite">{dayLabel(day, today)}</h2>
        <button type="button" className="icon-btn" onClick={() => go(addDays(day, 1))} aria-label="Next day">›</button>
      </nav>

      <section className="card stack" aria-labelledby="d-sum">
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <span className="card-label spacer" id="d-sum">{type === 'training' ? 'Training day' : 'Rest day'} target</span>
          <div className="segmented" role="group" aria-label="Day type" style={{ minWidth: 180 }}>
            <button type="button" aria-pressed={type === 'training'} onClick={() => void setDayType(day, dt.training ? null : 'training')}>Training</button>
            <button type="button" aria-pressed={type === 'rest'} onClick={() => void setDayType(day, dt.training ? 'rest' : null)}>Rest</button>
          </div>
        </div>
        {target ? (
          <>
            <div className="fuel-top">
              <Ring value={total.kcal} max={target.kcal} label="Calories" size={156}>
                <FuelIcon className="ring-ico" />
                <b>{Math.abs(left!).toLocaleString('en-US')}</b>
                <small>{left! >= 0 ? 'calories left' : 'calories over'}</small>
                <small className="muted tabular">{Math.round(total.kcal).toLocaleString('en-US')} / {target.kcal.toLocaleString('en-US')}</small>
              </Ring>
              <div className="macro-tiles">
                <MacroTile label="Protein" value={total.proteinG} target={target.proteinG} Icon={ProteinIcon} tint="violet" />
                <MacroTile label="Carbs" value={total.carbsG} target={target.carbsG} Icon={GrainIcon} tint="amber" />
                <MacroTile label="Fat" value={total.fatG} target={target.fatG} Icon={DropIcon} tint="orange" />
                {target.fiberG ? <MacroTile label="Fiber" value={total.fiberG ?? 0} target={target.fiberG} Icon={LeafIcon} tint="green" /> : null}
              </div>
            </div>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <span className="muted small spacer tabular">{Math.round(total.kcal).toLocaleString('en-US')} of {target.kcal.toLocaleString('en-US')} kcal eaten</span>
              {left! >= MIN_KCAL_LEFT && <Link to={`/fuel/fits${day === localDay() ? '' : `?day=${day}`}`} className="small">What fits?</Link>}
            </div>
            <p className="xsmall muted">
              {dt.override ? 'You set this day type.' : dt.hasWorkout ? 'Training day because a workout is logged.' : dt.planned ? `Training day because ${dt.planned} is in your weekly plan.` : 'Rest day because no workout is logged or planned.'} Targets are estimates you confirmed in setup.
            </p>
          </>
        ) : (
          <>
            <span className="big-number">{Math.round(total.kcal).toLocaleString('en-US')} <span className="muted small">kcal eaten</span></span>
            <Link to="/onboarding" className="small">Set calorie and protein targets</Link>
          </>
        )}
      </section>

      <ActionTiles
        label="Fuel shortcuts"
        items={[
          { to: `/fuel/add?meal=${mealNow()}${day === localDay() ? '' : `&day=${day}`}`, label: 'Log food', Icon: PlusIcon },
          { to: `/fuel/add?tab=meals&meal=${mealNow()}${day === localDay() ? '' : `&day=${day}`}`, label: 'Meals', Icon: MealIcon },
          { to: `/fuel/add?scan=1&meal=${mealNow()}${day === localDay() ? '' : `&day=${day}`}`, label: 'Scan', Icon: ScanIcon },
          { to: '/fuel/plan', label: 'Plan', Icon: PlanIcon },
        ]}
      />

      {undo && (
        <div role="status" className="card row">
          <span className="spacer">Removed {undo.foodName}.</span>
          <button type="button" className="btn btn-ghost" onClick={async () => { await restoreEntry(undo); setUndo(null); }}>Undo</button>
        </div>
      )}

      {MEALS.map((meal) => {
        const list = entries.filter((e) => e.meal === meal);
        return (
          <section key={meal} className={`card meal-card tint-${MEAL_LOOK[meal].tint}`} aria-labelledby={`m-${meal}`}>
            <div className="meal-head">
              <span className="meal-ico">{(() => { const I = MEAL_LOOK[meal].Icon; return <I />; })()}</span>
              <div className="spacer meal-title">
                <h3 id={`m-${meal}`}>{MEAL_LABEL[meal]}</h3>
                <span className="small muted">{MEAL_LOOK[meal].tag}</span>
              </div>
              <span className="tabular meal-kcal">{Math.round(byMeal[meal].kcal)} kcal</span>
              <Link to={`/fuel/add?meal=${meal}&day=${day}`} className="meal-add" aria-label={`Add food to ${MEAL_LABEL[meal]}`}>+ Add food</Link>
            </div>
            {list.length > 0 && (
              <ul className="list">
                {list.map((e) => (
                  <li key={e.id}>
                    <button type="button" className="list-row" onClick={() => { setEditing(e); setQty(e.quantity); setMeal(e.meal); setUnit({ label: e.servingLabel, amount: e.servingAmount }); }}>
                      <span className="spacer">
                        <span style={{ display: 'block', fontWeight: 500 }}>{e.foodName}</span>
                        <span className="small muted">
                          {amountText(e.quantity, e.servingLabel)}
                          {e.brand ? ` · ${e.brand}` : ''} · P {Math.round(e.nutrients.proteinG)} · C {Math.round(e.nutrients.carbsG)} · F {Math.round(e.nutrients.fatG)}
                        </span>
                      </span>
                      <span className="tabular">{Math.round(e.nutrients.kcal)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="row meal-foot">
              {list.length > 0 && (
                <button type="button" className="btn btn-ghost" onClick={() => setSaving({ meal, entries: list })} aria-label={`Save ${MEAL_LABEL[meal]} as a meal`}>
                  Save as meal
                </button>
              )}
              {day <= today && (planned ?? []).some((p) => p.meal === meal) && (
                <button type="button" className="btn btn-ghost spacer" onClick={() => void logPlanned(day, meal)} aria-label={`Log planned ${MEAL_LABEL[meal]}`}>
                  Log planned ({(planned ?? []).filter((p) => p.meal === meal).length})
                </button>
              )}
            </div>
          </section>
        );
      })}

      <WaterCard day={day} />

      <MicrosCard entries={entries.map((e) => e.nutrients)} profile={profile} />

      {entries.length === 0 && (yesterdayCount ?? 0) > 0 && (
        <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => void copyDay(addDays(day, -1), day)}>
          Copy {dayLabel(addDays(day, -1), today).toLowerCase() === 'yesterday' ? "yesterday's" : 'previous day’s'} food ({yesterdayCount})
        </button>
      )}

      {savedName && <p role="status" className="small" style={{ color: 'var(--accent)' }}>Saved "{savedName}". Find it in Add food › Meals.</p>}
      <SaveMealSheet entries={saving?.entries ?? null} meal={saving?.meal ?? 'breakfast'} onClose={() => setSaving(null)} onSaved={(n) => { setSaving(null); setSavedName(n); }} />

      <Sheet open={editing !== null} title={editing?.foodName ?? 'Food'} onClose={() => setEditing(null)}>
        {editing && (
          <>
            <p className="small muted">{SOURCE_LABEL[editing.source]}{editing.brand ? ` · ${editing.brand}` : ''}</p>
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <label className="field spacer">
                <span>Amount</span>
                <NumberInput className="input" value={qty} onValue={setQty} aria-label="Amount" />
              </label>
              {(() => {
                const options = unitOptions({ label: editing.servingLabel, amount: editing.servingAmount }, editFood);
                if (!options.some((o) => o.label === unit.label)) options.push(unit);
                return options.length > 1 ? (
                  <label className="field spacer">
                    <span>Unit</span>
                    <select
                      className="input"
                      aria-label="Unit"
                      value={unit.label}
                      onChange={(ev) => {
                        const next = options.find((o) => o.label === ev.target.value);
                        if (!next) return;
                        if (qty) setQty(convertAmount(qty, unit, next));
                        setUnit(next);
                      }}
                    >
                      {options.map((o) => <option key={o.label} value={o.label}>{/^(g|ml|oz|fl oz)$/.test(o.label) ? o.label : `× ${o.label}`}</option>)}
                    </select>
                  </label>
                ) : (
                  <span className="small muted" style={{ paddingBottom: 12 }}>× {editing.servingLabel}</span>
                );
              })()}
            </div>
            <label className="field">
              <span>Meal</span>
              <select className="input" value={meal} onChange={(ev) => setMeal(ev.target.value as Meal)}>
                {MEALS.map((m) => <option key={m} value={m}>{MEAL_LABEL[m]}</option>)}
              </select>
            </label>
            <button
              type="button"
              className="btn btn-block"
              disabled={!qty || qty <= 0}
              onClick={async () => {
                await updateEntry(editing, { quantity: qty, meal, serving: unit });
                setEditing(null);
              }}
            >
              Save
            </button>
            <button type="button" className="btn btn-danger btn-block" onClick={() => void remove(editing.id!)}>Remove from diary</button>
          </>
        )}
      </Sheet>
    </div>
  );
}
