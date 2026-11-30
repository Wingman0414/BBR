import { useState } from 'react';
import type { ExerciseKind } from '../../domain/exercises';
import { beatsLast, type LoggedSet } from '../../domain/training';
import type { UnitSystem } from '../../domain/units';
import { clock, distFromDisplay, distLabel, distToDisplay, formatSet, fromDisplay, parseClock, toDisplay, unitLabel } from '../../domain/weights';
import { NumberInput } from '../../components/NumberInput';
import { TrophyIcon } from '../../components/Icons';
import { SET_TYPE_LABEL, setLabel } from './SetTable';

interface Props {
  kind: ExerciseKind;
  units: UnitSystem;
  name: string;
  sets: (LoggedSet & { repsMax?: number })[];
  previous: LoggedSet[];
  /** One flag per set: a personal record. */
  prs: boolean[];
  onChange: (index: number, patch: Partial<LoggedSet>) => void;
  onSetMenu: (index: number) => void;
  onToggle: (index: number) => void;
}

/**
 * TR-04 logging rows (v0.8n): a set you still have to do shows its inputs; a done set folds into one
 * line, "65 lb × 12", with a PR badge. Tap a done line to change it.
 */
export function SetList({ kind, units, name, sets, previous, prs, onChange, onSetMenu, onToggle }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const plainTime = kind === 'distance' ? 'min' : 'sec';
  return (
    <ol className="set-list">
      {sets.map((s, i) => {
        const label = setLabel(sets, i);
        const p = previous[i];
        const what = `${name} set ${label}`;
        const editing = !s.done || open === i;
        const beat = beatsLast({ ...s, done: !!s.done }, p, kind);
        return (
          <li key={i} className={`set-row${s.done ? ' done' : ''}`}>
            <button type="button" className={`set-label ${s.type}`} onClick={() => onSetMenu(i)} aria-label={`Set ${label}, ${SET_TYPE_LABEL[s.type]}. Options`}>
              {label}
            </button>
            {editing ? (
              <div className="set-edit">
                {kind === 'weight' && (
                  <NumberInput
                    className="cell-input"
                    aria-label={`${what} weight in ${unitLabel(units)}`}
                    value={toDisplay(s.weightKg, units)}
                    placeholder={p?.weightKg ? String(toDisplay(p.weightKg, units)) : unitLabel(units)}
                    onValue={(v) => onChange(i, { weightKg: fromDisplay(v, units) })}
                  />
                )}
                {kind === 'distance' && (
                  <NumberInput
                    className="cell-input"
                    aria-label={`${what} distance in ${distLabel(units)}`}
                    value={distToDisplay(s.distanceM, units)}
                    placeholder={p?.distanceM ? String(distToDisplay(p.distanceM, units)) : distLabel(units)}
                    onValue={(v) => onChange(i, { distanceM: distFromDisplay(v, units) })}
                  />
                )}
                {(kind === 'weight' || kind === 'distance') && <span className="set-x" aria-hidden="true">{kind === 'weight' ? '×' : 'in'}</span>}
                {kind === 'weight' || kind === 'reps' ? (
                  <NumberInput className="cell-input" aria-label={`${what} reps`} value={s.reps} decimals={0} placeholder={s.repsMax ? String(s.repsMax) : 'reps'} onValue={(v) => onChange(i, { reps: v })} />
                ) : (
                  <input
                    className="cell-input"
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label={`${what} time, minutes and seconds`}
                    placeholder={p?.durationSec ? clock(p.durationSec) : 'm:ss'}
                    defaultValue={s.durationSec ? clock(s.durationSec) : ''}
                    onChange={(e) => {
                      if (/^[\d:.]*$/.test(e.target.value)) onChange(i, { durationSec: parseClock(e.target.value, plainTime) });
                    }}
                  />
                )}
                <span className="set-prev">{p ? formatSet(p, kind, units) : ''}</span>
                {s.done && open === i && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(null)}>Done</button>
                )}
              </div>
            ) : (
              <button type="button" className="set-summary" aria-label={`Change ${what}, ${formatSet(s, kind, units)}`} onClick={() => setOpen(i)}>
                <span className="tabular">{formatSet(s, kind, units)}</span>
                {beat && (
                  <span className="ghost-beat" title="Beat last time">
                    ▲<span className="visually-hidden"> Beat last time</span>
                  </span>
                )}
                {prs[i] && (
                  <span className="tag tag-pr"><TrophyIcon width={14} height={14} /> PR</span>
                )}
              </button>
            )}
            <button type="button" className="check" aria-pressed={!!s.done} aria-label={`Mark ${what} ${s.done ? 'not done' : 'done'}`} onClick={() => { setOpen(null); onToggle(i); }}>
              ✓
            </button>
          </li>
        );
      })}
    </ol>
  );
}
