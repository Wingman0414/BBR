import { useEffect, useState, type InputHTMLAttributes } from 'react';
import type { ExerciseKind } from '../../domain/exercises';
import { beatsLast, type LoggedSet, type SetType } from '../../domain/training';
import type { UnitSystem } from '../../domain/units';
import { clock, distFromDisplay, distLabel, distToDisplay, formatSet, fromDisplay, parseClock, toDisplay, unitLabel } from '../../domain/weights';
import { NumberInput } from '../../components/NumberInput';

export const SET_TYPE_LABEL: Record<SetType, string> = { normal: 'Working', warmup: 'Warm-up', drop: 'Drop set' };

/** A set row's values, shared by routine plans and logged sets. */
export interface SetRow {
  type: SetType;
  weightKg?: number;
  reps?: number;
  repsMin?: number;
  repsMax?: number;
  durationSec?: number;
  distanceM?: number;
  done?: boolean;
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  shown: string;
  /** Returns false to reject a keystroke. */
  onText: (t: string) => boolean | void;
}

/** Text field that keeps what is typed while focused and shows the formatted value otherwise. */
function TextField({ shown, onText, ...rest }: TextFieldProps) {
  const [text, setText] = useState(shown);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(shown);
  }, [shown, focused]);
  return (
    <input
      {...rest}
      autoComplete="off"
      value={text}
      onFocus={(e) => {
        setFocused(true);
        e.target.select();
      }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        if (onText(e.target.value) === false) return;
        setText(e.target.value);
      }}
    />
  );
}

export const repsText = (min?: number, max?: number) => (min === undefined && max === undefined ? '' : min === max || max === undefined ? String(min) : min === undefined ? String(max) : `${min}-${max}`);

/** "8-12" -> {8, 12}; "10" -> {10, 10}. */
export function parseReps(t: string): { repsMin?: number; repsMax?: number } | null {
  const m = t.trim().match(/^(\d*)\s*(?:[-–]\s*(\d*))?$/);
  if (!m) return null;
  const a = m[1] ? Number(m[1]) : undefined;
  const b = m[2] ? Number(m[2]) : undefined;
  if (b === undefined) return { repsMin: a, repsMax: a };
  return { repsMin: a, repsMax: b };
}

export function setLabel(sets: { type: SetType }[], i: number): string {
  const s = sets[i]!;
  if (s.type === 'warmup') return 'W';
  if (s.type === 'drop') return 'D';
  return String(sets.slice(0, i + 1).filter((x) => x.type === 'normal').length);
}

interface Props {
  mode: 'plan' | 'log';
  kind: ExerciseKind;
  units: UnitSystem;
  /** Exercise name, for accessible labels. */
  name: string;
  sets: SetRow[];
  previous: LoggedSet[];
  onChange: (index: number, patch: Partial<SetRow>) => void;
  onSetMenu: (index: number) => void;
  onToggle?: (index: number) => void;
}

/** TR-03 / TR-04 set grid: Set · Previous · inputs for the exercise type · done. */
export function SetTable({ mode, kind, units, name, sets, previous, onChange, onSetMenu, onToggle }: Props) {
  const plainTime = kind === 'distance' ? 'min' : 'sec';
  return (
    <table className="sets">
      <thead>
        <tr>
          <th scope="col">Set</th>
          <th scope="col">Previous</th>
          {kind === 'weight' && <th scope="col">{unitLabel(units)}</th>}
          {kind === 'distance' && <th scope="col">{distLabel(units)}</th>}
          {kind === 'weight' || kind === 'reps' ? <th scope="col">Reps</th> : <th scope="col">Time</th>}
          {mode === 'log' && <th scope="col"><span aria-hidden="true">✓</span><span className="visually-hidden">Done</span></th>}
        </tr>
      </thead>
      <tbody>
        {sets.map((s, i) => {
          const label = setLabel(sets, i);
          const p = previous[i];
          const what = `${name} set ${label}`;
          return (
            <tr key={i} className={s.done ? 'done' : undefined}>
              <td>
                <button type="button" className={`set-label ${s.type}`} onClick={() => onSetMenu(i)} aria-label={`Set ${label}, ${SET_TYPE_LABEL[s.type]}. Options`}>
                  {label}
                </button>
              </td>
              <td className="prev">
                {p ? formatSet(p, kind, units) : '—'}
                {mode === 'log' && beatsLast({ ...s, done: !!s.done }, p, kind) && (
                  <span className="ghost-beat" title="Beat last time">
                    {' '}▲<span className="visually-hidden"> Beat last time</span>
                  </span>
                )}
              </td>
              {kind === 'weight' && (
                <td>
                  <NumberInput
                    className="cell-input"
                    aria-label={`${what} weight in ${unitLabel(units)}`}
                    value={toDisplay(s.weightKg, units)}
                    placeholder={p?.weightKg ? String(toDisplay(p.weightKg, units)) : undefined}
                    onValue={(v) => onChange(i, { weightKg: fromDisplay(v, units) })}
                  />
                </td>
              )}
              {kind === 'distance' && (
                <td>
                  <NumberInput
                    className="cell-input"
                    aria-label={`${what} distance in ${distLabel(units)}`}
                    value={distToDisplay(s.distanceM, units)}
                    placeholder={p?.distanceM ? String(distToDisplay(p.distanceM, units)) : undefined}
                    onValue={(v) => onChange(i, { distanceM: distFromDisplay(v, units) })}
                  />
                </td>
              )}
              <td>
                {kind === 'weight' || kind === 'reps' ? (
                  mode === 'plan' ? (
                    <TextField
                      className="cell-input"
                      inputMode="numeric"
                      aria-label={`${what} reps, a number or a range like 8-12`}
                      placeholder={p?.reps ? String(p.reps) : '8-12'}
                      shown={repsText(s.repsMin, s.repsMax)}
                      onText={(t) => {
                        const r = parseReps(t);
                        if (!r) return false;
                        onChange(i, r);
                      }}
                    />
                  ) : (
                    <NumberInput className="cell-input" aria-label={`${what} reps`} value={s.reps} decimals={0} placeholder={s.repsMax ? String(s.repsMax) : undefined} onValue={(v) => onChange(i, { reps: v })} />
                  )
                ) : (
                  <TextField
                    className="cell-input"
                    inputMode="numeric"
                    aria-label={`${what} time, minutes and seconds`}
                    placeholder={p?.durationSec ? clock(p.durationSec) : 'm:ss'}
                    shown={s.durationSec ? clock(s.durationSec) : ''}
                    onText={(t) => {
                      if (!/^[\d:.]*$/.test(t)) return false;
                      onChange(i, { durationSec: parseClock(t, plainTime) });
                    }}
                  />
                )}
              </td>
              {mode === 'log' && (
                <td>
                  <button type="button" className="check" aria-pressed={!!s.done} aria-label={`Mark ${what} ${s.done ? 'not done' : 'done'}`} onClick={() => onToggle?.(i)}>
                    ✓
                  </button>
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
