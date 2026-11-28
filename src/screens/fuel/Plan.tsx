import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type PlanItem } from '../../data/db';
import { useDayType, useProfile } from '../../data/hooks';
import { setDayType } from '../../data/fuel';
import { clearPlanDay, copyPlanDay, deletePlanItem, logPlanned, restorePlanItem, updatePlanItem } from '../../data/kitchen';
import { addDays, dayLabel, localDay } from '../../domain/dates';
import { planNutrients, weekOf } from '../../domain/kitchen';
import { amountText, dayType, MEAL_LABEL, MEALS, SOURCE_LABEL, sumNutrients, type Food, type Meal, type Nutrients } from '../../domain/nutrition';
import { NumberInput } from '../../components/NumberInput';
import { Sheet } from '../../components/Sheet';
import { MacroRow } from './Diary';

const short = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
const dateNum = (day: string) => new Date(`${day}T12:00:00`).getDate();
const monthDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** Plan items for a set of days, with their live numbers and whether each is already in the diary. */
function usePlanDays(days: string[]) {
  const key = days.join(',');
  return useLiveQuery(async () => {
    const items = await db.plan.where('day').anyOf(days).toArray();
    items.sort((a, b) => a.at - b.at);
    const foods = await db.foods.bulkGet([...new Set(items.map((i) => i.foodId))]);
    const foodMap = new Map(foods.filter((f): f is Food => !!f).map((f) => [f.id, f]));
    const entryIds = items.map((i) => i.loggedEntryId).filter((id): id is number => id !== undefined);
    const entries = await db.diary.bulkGet(entryIds);
    const alive = new Set(entries.filter((e) => !!e).map((e) => e!.id));
    return items.map((item) => ({
      item,
      nutrients: planNutrients(item, foodMap.get(item.foodId)),
      logged: item.loggedEntryId !== undefined && alive.has(item.loggedEntryId),
    }));
  }, [key]);
}

type Row = { item: PlanItem; nutrients: Nutrients; logged: boolean };

/** FD-08 meal plan */
export function Plan() {
  const [params, setParams] = useSearchParams();
  const today = localDay();
  const day = params.get('day') ?? today;
  const go = (d: string) => setParams(d === today ? {} : { day: d }, { replace: true });
  const week = weekOf(day);
  const rows = usePlanDays(week);
  const profile = useProfile();
  const dt = useDayType(day);
  const [editing, setEditing] = useState<PlanItem | null>(null);
  const [qty, setQty] = useState<number | undefined>(1);
  const [meal, setMeal] = useState<Meal>('breakfast');
  const [undo, setUndo] = useState<PlanItem | null>(null);
  const [repeat, setRepeat] = useState(false);
  const [targets, setTargets] = useState<string[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [status, setStatus] = useState('');

  if (!rows || !dt) return null;
  const dayRows = rows.filter((r) => r.item.day === day);
  const type = dayType(dt.override, dt.hasWorkout);
  const target = profile?.targets ? (type === 'training' ? profile.targets.trainingDay : profile.targets.restDay) : undefined;
  const total = sumNutrients(dayRows.map((r) => r.nutrients));
  const kcalFor = (d: string) => Math.round(sumNutrients(rows.filter((r) => r.item.day === d).map((r) => r.nutrients)).kcal);
  const canLog = day <= today;
  const unlogged = (list: Row[]) => list.filter((r) => !r.logged);

  const remove = async (id: number) => {
    const item = await deletePlanItem(id);
    setEditing(null);
    if (item) {
      setUndo(item);
      window.setTimeout(() => setUndo((u) => (u === item ? null : u)), 8000);
    }
  };

  const logMeal = async (m?: Meal) => {
    const n = await logPlanned(day, m);
    setStatus(n ? `Logged ${n} ${n === 1 ? 'item' : 'items'} to the diary.` : 'Nothing left to log.');
  };

  const nextWeek = weekOf(addDays(week[0]!, 7));

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <nav className="day-nav" aria-label="Week">
        <button type="button" className="icon-btn" onClick={() => go(addDays(day, -7))} aria-label="Previous week">‹</button>
        <h2 className="spacer" style={{ textAlign: 'center', fontSize: '1.125rem' }} aria-live="polite">
          {monthDay(week[0]!)} – {monthDay(week[6]!)}
        </h2>
        <button type="button" className="icon-btn" onClick={() => go(addDays(day, 7))} aria-label="Next week">›</button>
      </nav>

      <div className="week-strip" role="group" aria-label="Day of the week">
        {week.map((d) => (
          <button key={d} type="button" aria-pressed={d === day} aria-label={`${dayLabel(d, today)}, ${kcalFor(d)} kcal planned`} onClick={() => go(d)} className={d === today ? 'is-today' : undefined}>
            <span className="xsmall">{short(d)}</span>
            <b className="num">{dateNum(d)}</b>
            <span className="xsmall muted tabular">{kcalFor(d) || '–'}</span>
          </button>
        ))}
      </div>

      <section className="card stack" aria-labelledby="p-sum">
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <span className="card-label spacer" id="p-sum">{dayLabel(day, today)} · {type === 'training' ? 'Training day' : 'Rest day'}</span>
          <div className="segmented" role="group" aria-label="Day type" style={{ minWidth: 180 }}>
            <button type="button" aria-pressed={type === 'training'} onClick={() => void setDayType(day, dt.hasWorkout ? null : 'training')}>Training</button>
            <button type="button" aria-pressed={type === 'rest'} onClick={() => void setDayType(day, dt.hasWorkout ? 'rest' : null)}>Rest</button>
          </div>
        </div>
        <div className="row" style={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
          <span className="big-number">{Math.round(total.kcal).toLocaleString('en-US')}</span>
          <span className="muted small">kcal planned{target ? ` of ${target.kcal.toLocaleString('en-US')}` : ''}</span>
        </div>
        {target && (
          <div className="macro-grid">
            <MacroRow label="Protein" value={total.proteinG} target={target.proteinG} />
            <MacroRow label="Carbs" value={total.carbsG} target={target.carbsG} />
            <MacroRow label="Fat" value={total.fatG} target={target.fatG} />
            <MacroRow label="Fiber" value={total.fiberG ?? 0} target={target.fiberG} />
          </div>
        )}
        <p className="xsmall muted">Planned numbers are estimates from the food data and follow your recipes if you edit them. Nothing counts until it is in the diary.</p>
      </section>

      <div role="status" aria-live="polite" className="small" style={{ color: 'var(--accent)', marginBlock: status ? 0 : -8 }}>{status}</div>

      {undo && (
        <div role="status" className="card row">
          <span className="spacer">Removed {undo.foodName} from the plan.</span>
          <button type="button" className="btn btn-ghost" onClick={async () => { await restorePlanItem(undo); setUndo(null); }}>Undo</button>
        </div>
      )}

      {MEALS.map((m) => {
        const list = dayRows.filter((r) => r.item.meal === m);
        const kcal = Math.round(sumNutrients(list.map((r) => r.nutrients)).kcal);
        const left = unlogged(list).length;
        return (
          <section key={m} className="card" aria-labelledby={`pm-${m}`}>
            <div className="row">
              <h3 id={`pm-${m}`} className="spacer" style={{ fontSize: '1rem' }}>{MEAL_LABEL[m]}</h3>
              <span className="small muted tabular">{kcal} kcal</span>
            </div>
            {list.length > 0 && (
              <ul className="list">
                {list.map(({ item, nutrients, logged }) => (
                  <li key={item.id}>
                    <button type="button" className="list-row" onClick={() => { setEditing(item); setQty(item.quantity); setMeal(item.meal); }}>
                      <span className="spacer">
                        <span style={{ display: 'block', fontWeight: 500 }}>{item.foodName}</span>
                        <span className="small muted">
                          {amountText(item.quantity, item.servingLabel)} · P {Math.round(nutrients.proteinG)} · C {Math.round(nutrients.carbsG)} · F {Math.round(nutrients.fatG)}
                          {logged ? ' · In diary' : ''}
                        </span>
                      </span>
                      <span className="tabular">{Math.round(nutrients.kcal)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="row" style={{ marginTop: 8 }}>
              <Link to={`/fuel/add?meal=${m}&day=${day}&to=plan`} className="btn btn-soft spacer" aria-label={`Plan food for ${MEAL_LABEL[m]}`}>+ Plan food</Link>
              {canLog && left > 0 && (
                <button type="button" className="btn spacer" onClick={() => void logMeal(m)} aria-label={`Log planned ${MEAL_LABEL[m]} to diary`}>
                  Log {left === list.length ? 'all' : left} to diary
                </button>
              )}
            </div>
          </section>
        );
      })}

      <Link to={`/fuel/grocery?week=${week[0]!}`} className="btn btn-block">Grocery list for this week</Link>
      {dayRows.length > 0 && (
        <div className="row">
          <button type="button" className="btn btn-ghost spacer" onClick={() => { setTargets([]); setRepeat(true); }}>Repeat this day…</button>
          <button type="button" className="btn btn-ghost spacer" onClick={() => setConfirmClear(true)}>Clear day</button>
        </div>
      )}

      <Sheet open={editing !== null} title={editing?.foodName ?? 'Food'} onClose={() => setEditing(null)}>
        {editing && (
          <>
            <p className="small muted">{SOURCE_LABEL[editing.source]}{editing.brand ? ` · ${editing.brand}` : ''}</p>
            <div className="row">
              <label className="field spacer">
                <span>Amount</span>
                <NumberInput className="input" value={qty} onValue={setQty} aria-label="Amount" />
              </label>
              <span className="small muted" style={{ alignSelf: 'flex-end', paddingBottom: 12 }}>× {editing.servingLabel}</span>
            </div>
            <label className="field">
              <span>Meal</span>
              <select className="input" value={meal} onChange={(ev) => setMeal(ev.target.value as Meal)}>
                {MEALS.map((x) => <option key={x} value={x}>{MEAL_LABEL[x]}</option>)}
              </select>
            </label>
            <button type="button" className="btn btn-block" disabled={!qty || qty <= 0} onClick={async () => { await updatePlanItem(editing, { quantity: qty, meal }); setEditing(null); }}>
              Save
            </button>
            {canLog && !rows.find((r) => r.item.id === editing.id)?.logged && (
              <button type="button" className="btn btn-soft btn-block" onClick={async () => { await updatePlanItem(editing, { quantity: qty, meal }); await logPlanned(day, undefined, [editing.id!]); setEditing(null); setStatus(`Logged ${editing.foodName} to the diary.`); }}>
                Log this to diary
              </button>
            )}
            <button type="button" className="btn btn-danger btn-block" onClick={() => void remove(editing.id!)}>Remove from plan</button>
          </>
        )}
      </Sheet>

      <Sheet open={repeat} title="Repeat this day on" onClose={() => setRepeat(false)}>
        <p className="small muted">Adds {dayLabel(day, today).toLowerCase() === 'today' ? "today's" : `${dayLabel(day, today)}'s`} {dayRows.length} planned {dayRows.length === 1 ? 'item' : 'items'} to the days you pick. Anything already planned there stays.</p>
        {[{ label: 'This week', days: week }, { label: 'Next week', days: nextWeek }].map((g) => (
          <fieldset key={g.label} className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
            <legend className="small muted">{g.label}</legend>
            <div className="week-strip">
              {g.days.map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={d === day}
                  aria-pressed={targets.includes(d)}
                  aria-label={dayLabel(d, today)}
                  onClick={() => setTargets((t) => (t.includes(d) ? t.filter((x) => x !== d) : [...t, d]))}
                >
                  <span className="xsmall">{short(d)}</span>
                  <b className="num">{dateNum(d)}</b>
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        <button
          type="button"
          className="btn btn-block"
          disabled={targets.length === 0}
          onClick={async () => {
            await copyPlanDay(day, targets);
            setRepeat(false);
            setStatus(`Copied to ${targets.length} ${targets.length === 1 ? 'day' : 'days'}.`);
          }}
        >
          Copy to {targets.length || ''} {targets.length === 1 ? 'day' : 'days'}
        </button>
      </Sheet>

      <Sheet open={confirmClear} title="Clear this day's plan?" onClose={() => setConfirmClear(false)}>
        <p className="small muted">Removes the {dayRows.length} planned {dayRows.length === 1 ? 'item' : 'items'}. Anything already logged stays in the diary.</p>
        <button type="button" className="btn btn-danger btn-block" onClick={async () => { await clearPlanDay(day); setConfirmClear(false); }}>Clear day</button>
      </Sheet>
    </div>
  );
}
