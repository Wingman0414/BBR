import { useMemo, useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { saveCustomExercise } from '../../data/training';
import type { Exercise } from '../../domain/exercises';
import { equipmentIn, guessMuscle, matchExercises, parsePlan, plannedSets, SURE_MATCH, type PlanRow } from '../../domain/planImport';
import type { RoutineExercise } from '../../domain/training';

const NEW = 'new';
const SKIP = 'skip';

const repsText = (r: PlanRow) =>
  r.durationSec ? `${r.sets} × ${r.durationSec}s` : r.repsMin ? `${r.sets} × ${r.repsMin === r.repsMax ? r.repsMin : `${r.repsMin}–${r.repsMax}`}` : `${r.sets} sets`;

interface Props {
  open: boolean;
  exercises: Exercise[];
  onClose: () => void;
  /** Exercises to add, and the pasted heading to use as the routine name if it has none. */
  onAdd: (items: RoutineExercise[], title?: string) => void;
  defaultRest: (kind: Exercise['kind']) => number;
}

/** v0.9f: paste a plan (a table or list of exercises, sets and reps) and review the matches before adding. */
export function PastePlan({ open, exercises, onClose, onAdd, defaultRest }: Props) {
  const [text, setText] = useState('');
  const [step, setStep] = useState<'paste' | 'review'>('paste');
  const [choice, setChoice] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const plan = useMemo(() => parsePlan(text), [text]);
  const matches = useMemo(() => plan.rows.map((r) => matchExercises(r.name, exercises)), [plan, exercises]);
  const byId = useMemo(() => new Map(exercises.map((x) => [x.id, x])), [exercises]);

  const close = () => {
    setStep('paste');
    setText('');
    setChoice([]);
    onClose();
  };

  const review = () => {
    setChoice(matches.map((m) => (m[0] && m[0].score >= SURE_MATCH ? m[0].exercise.id : NEW)));
    setStep('review');
  };

  const adding = choice.filter((c) => c !== SKIP).length;

  const add = async () => {
    setBusy(true);
    try {
      const out: RoutineExercise[] = [];
      for (const [i, row] of plan.rows.entries()) {
        const c = choice[i];
        if (!c || c === SKIP) continue;
        let ex = byId.get(c);
        if (c === NEW) {
          const kind = row.durationSec ? 'time' : 'weight';
          const name = row.name.slice(0, 80);
          const id = await saveCustomExercise({ name, primary: guessMuscle(row), secondary: [], equipment: equipmentIn(row.name) ?? 'other', kind });
          ex = { id, name, primary: guessMuscle(row), secondary: [], equipment: equipmentIn(row.name) ?? 'other', kind, custom: true };
        }
        if (!ex) continue;
        out.push({ exerciseId: ex.id, restSec: defaultRest(ex.kind), sets: plannedSets(row, ex.kind) });
      }
      onAdd(out, plan.title);
      close();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} title={step === 'paste' ? 'Paste a plan' : 'Check the exercises'} onClose={close}>
      {step === 'paste' ? (
        <div className="stack" style={{ gap: 12 }}>
          <p className="small muted">Paste a workout from a chat, a note or a website: one exercise per line with sets and reps, like a table or "Lat pulldown 3 x 8-12".</p>
          <label className="field">
            <span>Plan</span>
            <textarea className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Machine Chest Press\t3\t8–12\nLat pulldown 3 x 10'} />
          </label>
          {text.trim() && plan.rows.length === 0 && <p className="small" role="status">No exercises found. Each line needs a name, sets and reps.</p>}
          <button type="button" className="btn btn-block" disabled={plan.rows.length === 0} onClick={review}>
            {plan.rows.length > 0 ? `Read ${plan.rows.length} exercise${plan.rows.length === 1 ? '' : 's'}` : 'Read plan'}
          </button>
        </div>
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          <p className="small muted">BBR matched each line to its exercise list. Matches are a best guess, so check each one. Lines with no sure match become your own exercise.</p>
          <ul className="list paste-list">
            {plan.rows.map((row, i) => {
              const m = matches[i] ?? [];
              const c = choice[i] ?? NEW;
              return (
                <li key={i} className="stack" style={{ gap: 6, padding: '10px 0' }}>
                  <div className="row">
                    <b className="spacer">{row.name}</b>
                    <span className="small muted tabular">{repsText(row)}</span>
                  </div>
                  <select className="input" aria-label={`Exercise for ${row.name}`} value={c} onChange={(e) => setChoice((xs) => xs.map((x, j) => (j === i ? e.target.value : x)))}>
                    {m.map(({ exercise }) => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}
                    <option value={NEW}>New exercise: {row.name}</option>
                    <option value={SKIP}>Skip this line</option>
                  </select>
                  {c === NEW && <span className="xsmall muted">Added to your exercises{guessMuscle(row) !== 'full body' ? `, main muscle ${guessMuscle(row)}` : ''}. You can edit it later.</span>}
                </li>
              );
            })}
          </ul>
          <div className="row">
            <button type="button" className="btn btn-ghost" onClick={() => setStep('paste')}>Back</button>
            <button type="button" className="btn spacer" disabled={adding === 0 || busy} onClick={() => void add()}>
              {busy ? 'Adding…' : `Add ${adding} exercise${adding === 1 ? '' : 's'}`}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
