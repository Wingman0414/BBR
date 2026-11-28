import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Measurement } from '../../data/db';
import { deleteMeasurement, restoreMeasurement, saveMeasurements } from '../../data/progress';
import { changeText, cmToInput, formatLength, inputToCm, LENGTH_RANGE_CM, lengthUnit, SITE_HINT, SITE_LABEL, SITES, summarize, type MeasureSite } from '../../domain/body';
import { localDay } from '../../domain/dates';
import type { UnitSystem } from '../../domain/units';
import { NumberInput } from '../../components/NumberInput';
import { Sheet } from '../../components/Sheet';

const longDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** PR-03 body measurements */
export function Measurements({ units }: { units: UnitSystem }) {
  const entries = useLiveQuery(() => db.measurements.orderBy('day').toArray(), []);
  const [adding, setAdding] = useState(false);
  const [day, setDay] = useState(localDay());
  const [values, setValues] = useState<Partial<Record<MeasureSite, number>>>({});
  const [error, setError] = useState('');
  const [site, setSite] = useState<MeasureSite | null>(null);
  const [undo, setUndo] = useState<Measurement | null>(null);
  if (!entries) return null;
  const summary = summarize(entries);
  const u = lengthUnit(units);

  const open = () => {
    setDay(localDay());
    setValues({});
    setError('');
    setAdding(true);
  };

  const save = async () => {
    const cm: Partial<Record<MeasureSite, number>> = {};
    for (const s of SITES) {
      const v = values[s];
      if (v === undefined) continue;
      const c = inputToCm(v, units);
      if (c < LENGTH_RANGE_CM.min || c > LENGTH_RANGE_CM.max) {
        return setError(`${SITE_LABEL[s]} looks off. Enter it in ${u === 'cm' ? 'centimetres' : 'inches'}.`);
      }
      cm[s] = Math.round(c * 10) / 10;
    }
    if (!Object.keys(cm).length) return setError('Enter at least one measurement.');
    if (day > localDay()) return setError('Pick today or an earlier day.');
    await saveMeasurements(day, cm);
    setAdding(false);
  };

  const siteEntries = site ? entries.filter((e) => e.site === site).reverse() : [];

  return (
    <section className="card stack" aria-labelledby="p-measure">
      <div className="row">
        <h2 id="p-measure" className="spacer" style={{ fontSize: '1.125rem' }}>Measurements</h2>
        <button type="button" className="btn btn-soft" onClick={open}>+ Add</button>
      </div>
      {summary.length === 0 ? (
        <p className="small muted">Tape measurements show changes the scale can miss. Measure the same way each time, ideally in the morning.</p>
      ) : (
        <ul className="list">
          {summary.map((s) => (
            <li key={s.site}>
              <button type="button" className="list-row" onClick={() => setSite(s.site)} aria-label={`${SITE_LABEL[s.site]}, ${formatLength(s.latest.cm, units)}. Show history`}>
                <span className="spacer">
                  <span style={{ display: 'block', fontWeight: 500 }}>{SITE_LABEL[s.site]}</span>
                  <span className="small muted">
                    {longDate(s.latest.day)}
                    {s.since4Weeks !== null ? ` · ${changeText(s.since4Weeks, units)} in 4 weeks` : s.sinceFirst !== null ? ` · ${changeText(s.sinceFirst, units)} since first` : ''}
                  </span>
                </span>
                <span className="tabular">{formatLength(s.latest.cm, units)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {undo && (
        <div role="status" className="row">
          <span className="spacer small">Measurement deleted.</span>
          <button type="button" className="btn btn-ghost" onClick={async () => { await restoreMeasurement(undo); setUndo(null); }}>Undo</button>
        </div>
      )}

      <Sheet open={adding} title="Add measurements" onClose={() => setAdding(false)}>
        <label className="field">
          <span>Date</span>
          <input className="input" type="date" value={day} max={localDay()} onChange={(e) => setDay(e.target.value || localDay())} />
        </label>
        <p className="xsmall muted">Fill in any you measured, in {u}. Leave the rest empty.</p>
        <div className="measure-grid">
          {SITES.map((s) => (
            <label key={s} className="field">
              <span>{SITE_LABEL[s]}</span>
              <NumberInput className="input" value={values[s]} onValue={(v) => setValues((x) => ({ ...x, [s]: v }))} aria-label={`${SITE_LABEL[s]} in ${u}`} />
              <span className="xsmall muted">{SITE_HINT[s]}</span>
            </label>
          ))}
        </div>
        {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
        <button type="button" className="btn btn-block" onClick={() => void save()}>Save measurements</button>
      </Sheet>

      <Sheet open={site !== null} title={site ? SITE_LABEL[site] : 'Measurement'} onClose={() => setSite(null)}>
        <ul className="list">
          {siteEntries.map((e) => (
            <li key={e.id} className="row" style={{ minHeight: 52 }}>
              <span className="small muted" style={{ width: 120 }}>{longDate(e.day)}</span>
              <span className="tabular spacer">{cmToInput(e.cm, units)} {u}</span>
              <button
                type="button"
                className="btn btn-ghost"
                aria-label={`Delete ${SITE_LABEL[e.site]} on ${longDate(e.day)}`}
                onClick={async () => {
                  const m = await deleteMeasurement(e.id!);
                  if (m) {
                    setUndo(m);
                    window.setTimeout(() => setUndo((x) => (x === m ? null : x)), 8000);
                  }
                  if (siteEntries.length <= 1) setSite(null);
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </section>
  );
}
