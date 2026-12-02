import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { importBatches, planImport, runImport, undoImport, type ExerciseChoice } from '../../data/importHevy';
import { allExercises } from '../../data/training';
import { parseHevyCsv, type HevyParse } from '../../domain/hevyImport';
import { isEveryday, type Exercise } from '../../domain/exercises';
import { matchExercises } from '../../domain/planImport';

const CREATE = '__create__';

/** File.text() with a FileReader fallback for older browsers. */
const readText = (f: File): Promise<string> =>
  typeof f.text === 'function'
    ? f.text()
    : new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = () => rej(r.error);
        r.readAsText(f);
      });

/** ST-07 Import workout history from a Hevy CSV export. */
export function HevyImport() {
  const [parsed, setParsed] = useState<HevyParse | null>(null);
  const [choices, setChoices] = useState<Record<string, ExerciseChoice>>({});
  const [plan, setPlan] = useState<{ duplicates: number; fresh: number } | null>(null);
  const [lib, setLib] = useState<Exercise[]>([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState<string | null>(null);
  const batches = useLiveQuery(() => importBatches(), []);

  useEffect(() => {
    void allExercises().then((l) => setLib([...l].sort((a, b) => a.name.localeCompare(b.name))));
  }, [parsed]);

  const onFile = async (file: File | undefined) => {
    setStatus('');
    setParsed(null);
    if (!file) return;
    const p = parseHevyCsv(await readText(file));
    if (!p.workouts.length) {
      setStatus("That file has no workouts BBR can read. In Hevy, use Settings › Export & import data › Export workouts, then pick the .csv file here.");
      return;
    }
    const pl = await planImport(p);
    setParsed(p);
    setChoices(pl.choices);
    setPlan({ duplicates: pl.duplicates, fresh: pl.fresh });
  };

  const go = async () => {
    if (!parsed) return;
    setBusy(true);
    const r = await runImport(parsed, choices);
    setBusy(false);
    setParsed(null);
    setStatus(`Imported ${r.added} ${r.added === 1 ? 'workout' : 'workouts'}${r.created ? ` and created ${r.created} custom ${r.created === 1 ? 'exercise' : 'exercises'}` : ''}.`);
  };

  const first = parsed?.workouts[0];
  const last = parsed?.workouts[parsed.workouts.length - 1];
  const fmt = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const unmatched = parsed ? parsed.exerciseTitles.filter((t) => 'create' in (choices[t.title] ?? { create: true })) : [];
  const matched = parsed ? parsed.exerciseTitles.filter((t) => !('create' in (choices[t.title] ?? { create: true }))) : [];

  // The full library is thousands long: offer the closest names, then your own and the everyday list.
  const optionsFor = (title: string, chosen?: string) => {
    const seen = new Set<string>();
    const pick = lib.find((x) => x.id === chosen);
    return [...(pick ? [pick] : []), ...matchExercises(title, lib, 25).map((m) => m.exercise), ...lib.filter(isEveryday)].filter((x) => !seen.has(x.id) && !!seen.add(x.id));
  };

  const row = (t: { title: string; sets: number }) => {
    const c = choices[t.title];
    return (
      <li key={t.title} className="stack" style={{ gap: 4 }}>
        <span className="small"><b>{t.title}</b> <span className="muted">· {t.sets} sets</span></span>
        <select
          className="input"
          aria-label={`BBR exercise for ${t.title}`}
          value={c && 'use' in c ? c.use : CREATE}
          onChange={(e) => setChoices((x) => ({ ...x, [t.title]: e.target.value === CREATE ? { create: true } : { use: e.target.value } }))}
        >
          <option value={CREATE}>Create a new exercise: {t.title}</option>
          {optionsFor(t.title, c && 'use' in c ? c.use : undefined).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </li>
    );
  };

  return (
    <section className="card stack" aria-labelledby="s-import">
      <h2 id="s-import" style={{ fontSize: '1.125rem' }}>Import from Hevy</h2>
      <p className="small muted">
        In Hevy, go to Settings › Export & import data › Export workouts, save the .csv file, then choose it here. Your history, PRs and charts then include those workouts. Nothing is sent anywhere; the file is read on this device.
      </p>
      <label className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>
        Choose Hevy CSV
        <input type="file" accept=".csv,text/csv" className="visually-hidden" aria-label="Hevy CSV file" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
      </label>

      {parsed && plan && first && last && (
        <div className="stack" style={{ gap: 12 }}>
          <p className="small">
            <b>{parsed.workouts.length} workouts</b> from {fmt(first.startedAt)} to {fmt(last.startedAt)}, {parsed.exerciseTitles.length} exercises.
            {plan.duplicates ? ` ${plan.duplicates} already in BBR will be skipped.` : ''}
            {parsed.skippedRows ? ` ${parsed.skippedRows} rows could not be read and will be left out.` : ''}
          </p>
          {unmatched.length > 0 && (
            <div className="stack" style={{ gap: 8 }}>
              <p className="small">
                <b>{unmatched.length} {unmatched.length === 1 ? 'exercise needs' : 'exercises need'} a match.</b> Pick the BBR exercise, or keep "Create a new exercise".
              </p>
              <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 10 }}>{unmatched.map(row)}</ul>
            </div>
          )}
          {matched.length > 0 && (
            <details>
              <summary className="small">Matched automatically ({matched.length}), check if you like</summary>
              <ul className="stack" style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, gap: 10 }}>{matched.map(row)}</ul>
            </details>
          )}
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setParsed(null)}>Cancel</button>
            <button type="button" className="btn spacer" disabled={busy || plan.fresh === 0} onClick={() => void go()}>
              {plan.fresh === 0 ? 'Nothing new to import' : `Import ${plan.fresh} ${plan.fresh === 1 ? 'workout' : 'workouts'}`}
            </button>
          </div>
        </div>
      )}

      {status && <p role="status" className="small">{status} {status.startsWith('Imported') && <Link to="/train/history">See history</Link>}</p>}

      {batches && batches.length > 0 && (
        <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 6 }}>
          {batches.map((b) => (
            <li key={b.batch} className="row small">
              <span className="spacer muted">Imported {new Date(b.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: {b.count} workouts</span>
              <button type="button" className="btn btn-ghost" style={{ minHeight: 36, fontSize: '0.875rem' }} onClick={async () => {
                if (confirmUndo !== b.batch) return setConfirmUndo(b.batch);
                const n = await undoImport(b.batch);
                setConfirmUndo(null);
                setStatus(`Removed ${n} imported workouts.`);
              }}>
                {confirmUndo === b.batch ? `Remove ${b.count} workouts?` : 'Undo import'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
