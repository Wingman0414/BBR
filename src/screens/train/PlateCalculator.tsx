import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { NumberInput } from '../../components/NumberInput';
import { BARS, PLATES, describePlates, platesFor, type PlateLoad } from '../../domain/plates';
import type { UnitSystem } from '../../domain/units';
import { fromDisplay, toDisplay, unitLabel } from '../../domain/weights';

/** Bar and plates kept on this device only (a gym setting, not training data). */
const KEY = 'bbr.plates.v1';
type Prefs = Record<UnitSystem, { bar: number; plates: number[] }>;
const DEFAULTS: Prefs = { metric: { bar: 20, plates: PLATES.metric }, imperial: { bar: 45, plates: PLATES.imperial } };

function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Prefs> | null;
    const ok = (u: UnitSystem) => {
      const p = raw?.[u];
      return p && BARS[u].includes(p.bar) && Array.isArray(p.plates) ? { bar: p.bar, plates: p.plates.filter((x) => PLATES[u].includes(x)) } : DEFAULTS[u];
    };
    return { metric: ok('metric'), imperial: ok('imperial') };
  } catch {
    return DEFAULTS;
  }
}

/** Colour band per plate size, heaviest darkest; purely visual. */
function PlateStack({ load, units }: { load: PlateLoad; units: UnitSystem }) {
  const max = PLATES[units][0]!;
  return (
    <div className="plate-stack" aria-hidden="true">
      <span className="plate-sleeve" />
      {load.perSide.map((p, i) => (
        <span key={i} className="plate" style={{ height: `${36 + (p / max) * 64}px` }}>
          {p}
        </span>
      ))}
    </div>
  );
}

interface Props {
  open: boolean;
  onClose: () => void;
  units: UnitSystem;
  /** Starting target in kg (the set's weight). */
  initialKg?: number;
  /** When given, offers to put a different loadable weight into the set. */
  onUse?: (kg: number) => void;
}

/** TR-11 Plate calculator: plates per side for a target weight, in kg or lb plates. */
export function PlateCalculator({ open, onClose, units, initialKg, onUse }: Props) {
  return (
    <Sheet open={open} title="Plate calculator" onClose={onClose}>
      {open && <Calculator key={`${units}-${initialKg ?? ''}`} units={units} initialKg={initialKg} onUse={onUse} onClose={onClose} />}
    </Sheet>
  );
}

function Calculator({ units, initialKg, onUse, onClose }: Omit<Props, 'open'>) {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [target, setTarget] = useState<number | undefined>(() => toDisplay(initialKg, units));
  const mine = prefs[units];
  const u = unitLabel(units);
  const save = (patch: Partial<Prefs[UnitSystem]>) => {
    const next = { ...prefs, [units]: { ...mine, ...patch } };
    setPrefs(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage full or blocked: keep it for this visit */
    }
  };
  const togglePlate = (p: number) => save({ plates: mine.plates.includes(p) ? mine.plates.filter((x) => x !== p) : [...mine.plates, p] });
  const valid = target !== undefined && target > 0 && target <= (units === 'metric' ? 600 : 1300);
  const result = valid ? platesFor(target, mine.bar, mine.plates) : null;
  const use = (shown: number) => {
    onUse?.(fromDisplay(shown, units)!);
    onClose();
  };

  return (
    <div className="stack">
      <label className="field">
        <span>Target weight ({u})</span>
        <NumberInput className="input" aria-label={`Target weight in ${u}`} value={target} onValue={setTarget} />
      </label>

      <div className="field">
        <span id="pc-bar">Bar</span>
        <div className="segmented" role="group" aria-labelledby="pc-bar">
          {BARS[units].map((b) => (
            <button key={b} type="button" aria-pressed={mine.bar === b} onClick={() => save({ bar: b })}>
              {b ? `${b} ${u}` : 'No bar'}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span id="pc-plates">Plates you have</span>
        <div className="row" role="group" aria-labelledby="pc-plates" style={{ flexWrap: 'wrap', gap: 6 }}>
          {PLATES[units].map((p) => (
            <button key={p} type="button" className="tag" aria-pressed={mine.plates.includes(p)} onClick={() => togglePlate(p)} style={mine.plates.includes(p) ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : { opacity: 0.6 }}>
              {p}
            </button>
          ))}
        </div>
      </div>

      {target !== undefined && !valid && <p className="small notice" role="alert">Enter a weight between 0 and {units === 'metric' ? '600 kg' : '1,300 lb'}.</p>}

      {result && (
        <section className="card stack" aria-live="polite" aria-label="Plates to load">
          {result.belowBar ? (
            <p className="small">That's lighter than the bar ({mine.bar} {u}). Pick a lighter bar or no bar.</p>
          ) : (
            <>
              <span className="card-label">Each side</span>
              <p style={{ fontWeight: 600, fontSize: '1.125rem' }}>{describePlates(result.load.perSide)}</p>
              <PlateStack load={result.load} units={units} />
              <p className="small muted">
                {result.load.total} {u} total{mine.bar ? ` with a ${mine.bar} ${u} bar` : ''}.
              </p>
              {!result.exact && (
                <div className="stack" style={{ gap: 6 }}>
                  <p className="small notice" role="note">
                    {target} {u} can't be loaded exactly with these plates. Closest: {result.load.total} {u}
                    {result.above ? ` or ${result.above.total} ${u} (${describePlates(result.above.perSide)} each side)` : ''}.
                  </p>
                  {onUse && (
                    <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                      {result.load.total > 0 && <button type="button" className="btn btn-soft" onClick={() => use(result.load.total)}>Use {result.load.total} {u}</button>}
                      {result.above && <button type="button" className="btn btn-soft" onClick={() => use(result.above!.total)}>Use {result.above.total} {u}</button>}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      )}
      <p className="xsmall muted">Assumes the same plates on both sides. Bar and plates are remembered on this device.</p>
    </div>
  );
}
