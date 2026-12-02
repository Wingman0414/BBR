import { useEffect, useMemo, useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { useExercises } from '../../data/hooks';
import { EQUIPMENT, MUSCLES, LIST_PAGE, searchExercises, type Equip, type Exercise, type Muscle } from '../../domain/exercises';

interface Props {
  open: boolean;
  title?: string;
  multiple?: boolean;
  /** Shown first, e.g. substitutes. */
  suggested?: Exercise[];
  /** One line shown above the search, e.g. what a swap keeps. */
  hint?: string;
  onClose: () => void;
  onPick: (ids: string[]) => void;
}

/** TR-06 */
export function ExercisePicker({ open, title = 'Add exercises', multiple = true, suggested, hint, onClose, onPick }: Props) {
  const all = useExercises();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<Muscle | ''>('');
  const [equip, setEquip] = useState<Equip | ''>('');
  const [picked, setPicked] = useState<string[]>([]);
  const results = useMemo(() => searchExercises(all ?? [], q, muscle, equip), [all, q, muscle, equip]);
  const [shown, setShown] = useState(LIST_PAGE);
  useEffect(() => setShown(LIST_PAGE), [q, muscle, equip]);

  const close = () => {
    setPicked([]);
    setQ('');
    onClose();
  };

  const choose = (id: string) => {
    if (!multiple) {
      onPick([id]);
      close();
      return;
    }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const row = (x: Exercise) => (
    <li key={x.id}>
      <button type="button" className="list-row" onClick={() => choose(x.id)} aria-pressed={multiple ? picked.includes(x.id) : undefined}>
        <span className="spacer">
          <span style={{ display: 'block', fontWeight: 500 }}>{x.name}</span>
          <span className="small muted">{x.primary}{x.secondary.length ? ` + ${x.secondary.join(', ')}` : ''} · {x.equipment}{x.custom ? ' · yours' : ''}</span>
        </span>
        {multiple && <span className="tag" style={picked.includes(x.id) ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined}>{picked.includes(x.id) ? `#${picked.indexOf(x.id) + 1}` : 'Add'}</span>}
      </button>
    </li>
  );

  return (
    <Sheet open={open} title={title} onClose={close}>
      {hint && <p className="small muted">{hint}</p>}
      <input className="input" type="search" placeholder="Search exercises" aria-label="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="row">
        <select className="input" aria-label="Muscle" value={muscle} onChange={(e) => setMuscle(e.target.value as Muscle | '')}>
          <option value="">All muscles</option>
          {MUSCLES.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select className="input" aria-label="Equipment" value={equip} onChange={(e) => setEquip(e.target.value as Equip | '')}>
          <option value="">All equipment</option>
          {EQUIPMENT.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>
      <div style={{ maxHeight: '50vh', overflowY: 'auto' }}>
        {suggested && suggested.length > 0 && !q && !muscle && !equip && (
          <>
            <p className="small muted" style={{ marginTop: 4 }}>{hint ? 'Same muscle, fits your equipment' : 'Fits your equipment'}</p>
            <ul className="list">{suggested.slice(0, 6).map(row)}</ul>
            <p className="small muted" style={{ marginTop: 12 }}>All exercises</p>
          </>
        )}
        <ul className="list">{results.slice(0, shown).map(row)}</ul>
        {results.length > shown && (
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setShown((n) => n + LIST_PAGE * 4)}>
            Show more ({(results.length - shown).toLocaleString('en-US')} left)
          </button>
        )}
        {results.length === 0 && <p className="muted small">No matches. Create your own from the Exercises tab.</p>}
      </div>
      {multiple && (
        <button type="button" className="btn btn-block" disabled={picked.length === 0} onClick={() => { onPick(picked); close(); }}>
          {picked.length ? `Add ${picked.length} exercise${picked.length > 1 ? 's' : ''}` : 'Pick exercises'}
        </button>
      )}
    </Sheet>
  );
}
