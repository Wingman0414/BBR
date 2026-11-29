import { useState } from 'react';
import type { Routine } from '../../data/db';
import { useProfile } from '../../data/hooks';
import { setFuelFollowsPlan } from '../../data/repo';
import { clearWeekPlan, setWeekdayRoutine } from '../../data/training';
import { localDay } from '../../domain/dates';
import { hasPlan, weekdayOf, WEEKDAY_NAMES, WEEKDAY_SHORT, weekPlan } from '../../domain/schedule';
import { Sheet } from '../../components/Sheet';

/** TR-02 weekly plan: a routine or Rest for each day of the week. Home (and Fuel, if switched on) follows it. */
export function WeeklyPlan({ routines }: { routines: Routine[] }) {
  const profile = useProfile();
  const [editing, setEditing] = useState<number | null>(null);
  const plan = weekPlan(routines);
  const planned = hasPlan(routines);
  const todayIdx = weekdayOf(localDay());
  const byId = new Map(routines.map((r) => [r.id!, r]));
  const pick = async (routineId: number | null) => {
    if (editing === null) return;
    await setWeekdayRoutine(editing, routineId);
    setEditing(null);
  };
  const followsPlan = profile?.fuelFollowsPlan !== false;

  return (
    <section className="card stack weekly-plan" aria-labelledby="weekly-plan">
      <div className="row">
        <span id="weekly-plan" className="card-label spacer">Weekly plan</span>
        {planned && <button type="button" className="btn btn-ghost" style={{ minHeight: 32, fontSize: '0.875rem' }} onClick={() => void clearWeekPlan()}>Clear</button>}
      </div>
      <p className="small muted">
        {planned
          ? 'Pick a routine or Rest for each day. Home shows it automatically.'
          : 'Pick a routine or Rest for each day. Home shows it automatically. Until you do, Home suggests the routine you did longest ago.'}
      </p>
      <ul className="plan-days">
        {WEEKDAY_NAMES.map((name, i) => {
          const r = plan[i] !== null ? byId.get(plan[i]!) : undefined;
          return (
            <li key={name}>
              <button
                type="button"
                className="plan-day"
                aria-current={i === todayIdx ? 'date' : undefined}
                aria-label={`${name}: ${r ? r.name : 'Rest'}. Change`}
                onClick={() => setEditing(i)}
              >
                <b className="plan-day-name">{WEEKDAY_SHORT[i]}</b>
                <span className="spacer stack" style={{ gap: 0 }}>
                  <span className={r ? undefined : 'muted'}>{r ? r.name : 'Rest'}</span>
                  {(r || i === todayIdx) && (
                    <span className="xsmall muted">
                      {[r && `${r.exercises.length} ${r.exercises.length === 1 ? 'exercise' : 'exercises'}`, i === todayIdx && 'Today'].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </span>
                <span aria-hidden="true" className="muted">›</span>
              </button>
            </li>
          );
        })}
      </ul>
      {profile && (
        <label className="row switch-row">
          <span className="spacer">Match Fuel targets to the plan</span>
          <input type="checkbox" role="switch" className="switch" checked={followsPlan} onChange={(e) => void setFuelFollowsPlan(e.target.checked)} />
        </label>
      )}

      <Sheet open={editing !== null} title={editing !== null ? WEEKDAY_NAMES[editing]! : ''} onClose={() => setEditing(null)}>
        <div className="stack" style={{ gap: 8 }}>
          <button type="button" className="btn btn-ghost btn-block" aria-pressed={editing !== null && plan[editing] === null} onClick={() => void pick(null)}>Rest</button>
          {routines.map((r) => (
            <button key={r.id} type="button" className="btn btn-ghost btn-block" aria-pressed={editing !== null && plan[editing] === r.id} onClick={() => void pick(r.id!)}>
              {r.name}
            </button>
          ))}
        </div>
      </Sheet>
    </section>
  );
}
