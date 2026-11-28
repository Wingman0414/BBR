import { useState } from 'react';
import { Sheet } from './Sheet';
import { addWater, addWeight } from '../data/repo';
import { useNavigate } from 'react-router-dom';
import { useActiveWorkout, useProfile } from '../data/hooks';
import { mealNow } from '../screens/fuel/FuelCard';
import { weightInputToKg } from '../domain/units';

type Mode = 'menu' | 'weight';

export function QuickLogSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const profile = useProfile();
  const units = profile?.units ?? 'metric';
  const active = useActiveWorkout();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('menu');
  const [weight, setWeight] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const close = () => {
    setMode('menu');
    setWeight('');
    setError('');
    setDone('');
    onClose();
  };

  const logWater = async (ml: number) => {
    await addWater(ml);
    setDone(`Added ${ml} ml of water.`);
  };

  const saveWeight = async () => {
    const value = Number(weight.replace(',', '.'));
    const kg = weightInputToKg(value, units);
    if (!Number.isFinite(value) || kg < 25 || kg > 350) {
      setError(`Enter a weight between ${units === 'metric' ? '25 and 350 kg' : '55 and 770 lb'}.`);
      return;
    }
    await addWeight(kg);
    setDone('Weight saved.');
    setMode('menu');
    setWeight('');
    setError('');
  };

  return (
    <Sheet open={open} title={mode === 'weight' ? 'Log weight' : 'Quick log'} onClose={close}>
      {done && (
        <p role="status" className="small" style={{ color: 'var(--accent)' }}>
          {done}
        </p>
      )}
      {mode === 'menu' && (
        <div className="stack">
          <div className="card stack">
            <span className="card-label">Water</span>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-ghost" onClick={() => logWater(250)}>+250 ml</button>
              <button type="button" className="btn btn-ghost" onClick={() => logWater(500)}>+500 ml</button>
              <button type="button" className="btn btn-ghost" onClick={() => logWater(750)}>+750 ml</button>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => { setDone(''); setMode('weight'); }}>
            Body weight
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => { close(); navigate(active ? '/train/workout' : '/train'); }}>
            {active ? `Workout · resume ${active.name}` : 'Workout'}
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => { close(); navigate(`/fuel/add?meal=${mealNow()}`); }}>
            Food
          </button>
          <div className="stack" aria-label="Coming in later releases">
            <button type="button" className="btn btn-ghost btn-block" disabled>Daily check-in · arrives in v0.5</button>
          </div>
        </div>
      )}
      {mode === 'weight' && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void saveWeight();
          }}
        >
          <div className="field">
            <label htmlFor="ql-weight">Weight today</label>
            <div className="input-unit">
              <input
                id="ql-weight"
                className="input"
                inputMode="decimal"
                autoComplete="off"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                aria-describedby={error ? 'ql-weight-error' : undefined}
                aria-invalid={!!error}
                autoFocus
              />
              <span>{units === 'metric' ? 'kg' : 'lb'}</span>
            </div>
            {error && (
              <span id="ql-weight-error" className="small" style={{ color: 'var(--critical)' }}>
                {error}
              </span>
            )}
          </div>
          <div className="row">
            <button type="button" className="btn btn-ghost" onClick={() => setMode('menu')}>Back</button>
            <button type="submit" className="btn spacer">Save weight</button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
