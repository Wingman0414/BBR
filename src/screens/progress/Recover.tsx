import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type CheckIn } from '../../data/db';
import { deleteCheckIn, saveCheckIn } from '../../data/progress';
import { addDays, dayLabel, localDay } from '../../domain/dates';
import { BAND_ADVICE, BAND_LABEL, FACTOR_LABEL, MIN_FACTORS, readiness, SCALE_WORDS, WEIGHT, type Scale } from '../../domain/readiness';
import { NumberInput } from '../../components/NumberInput';
import { Estimate } from '../../components/Estimate';

type ScaleFactor = keyof typeof SCALE_WORDS;
const SCALE_FACTORS: ScaleFactor[] = ['sleepQuality', 'energy', 'soreness', 'stress'];

function ScalePicker({ factor, value, onChange }: { factor: ScaleFactor; value?: Scale; onChange: (v: Scale | undefined) => void }) {
  const [lo, hi] = SCALE_WORDS[factor];
  return (
    <div className="field">
      <span>{FACTOR_LABEL[factor]}</span>
      <div className="segmented" role="group" aria-label={`${FACTOR_LABEL[factor]}, 1 ${lo} to 5 ${hi}`}>
        {([1, 2, 3, 4, 5] as Scale[]).map((n) => (
          <button key={n} type="button" aria-pressed={value === n} aria-label={`${FACTOR_LABEL[factor]} ${n}`} onClick={() => onChange(value === n ? undefined : n)}>{n}</button>
        ))}
      </div>
      <div className="row xsmall muted"><span className="spacer">{lo}</span><span>{hi}</span></div>
    </div>
  );
}

/** RC-01 daily check-in and readiness estimate */
export function Recover() {
  const today = localDay();
  const [day, setDay] = useState(today);
  const history = useLiveQuery(() => db.checkIns.where('day').between(addDays(today, -60), today, true, true).toArray(), [today]);
  const saved = history?.find((c) => c.day === day);
  const [form, setForm] = useState<Partial<CheckIn>>({});
  const [status, setStatus] = useState('');
  const savedKey = saved ? `${saved.day}:${saved.at}` : `none:${day}`;
  useEffect(() => {
    setForm(saved ? { ...saved } : {});
    // Load the saved answers whenever the day or the saved record changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);
  if (!history) return null;

  const answered = (['sleepHours', ...SCALE_FACTORS] as const).filter((f) => form[f] !== undefined).length;
  const live = readiness({ day, ...form }, history);
  const recent = [...history].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 14);

  const save = async () => {
    const hours = form.sleepHours;
    if (hours !== undefined && (hours < 0 || hours > 16)) return setStatus('Sleep should be between 0 and 16 hours.');
    await saveCheckIn({ day, sleepHours: hours, sleepQuality: form.sleepQuality, soreness: form.soreness, energy: form.energy, stress: form.stress, note: form.note?.trim() || undefined });
    setStatus(`Saved ${dayLabel(day, today).toLowerCase() === 'today' ? "today's" : `${dayLabel(day, today)}'s`} check-in.`);
  };

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <section className="card stack" aria-labelledby="r-ready">
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <span className="card-label spacer" id="r-ready">Readiness · {dayLabel(day, today)}</span>
          <Estimate
            method={[
              `Built only from your check-in answers, weighted: sleep length ${WEIGHT.sleepHours}%, sleep quality ${WEIGHT.sleepQuality}%, soreness ${WEIGHT.soreness}%, energy ${WEIGHT.energy}%, stress ${WEIGHT.stress}%.`,
              '7 to 10 hours of sleep counts fully; less counts less.',
              `Needs at least ${MIN_FACTORS} answers. Missing answers are left out, not guessed.`,
              'Compared with your own average over the last 4 weeks once you have 7 check-ins.',
              'A guide for the day, not a medical assessment.',
            ]}
          />
        </div>
        {live.score === null ? (
          <p className="small muted">Answer at least {MIN_FACTORS} of the questions below to see an estimate{answered ? ` (${answered} so far)` : ''}.</p>
        ) : (
          <>
            <div className="row" style={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
              <span className="big-number">{live.score}</span>
              <span className="small">/ 100 · {BAND_LABEL[live.band!]}</span>
              <span className="spacer" />
              {live.vsUsual !== null && <span className="small muted">{live.vsUsual === 0 ? 'About your usual' : `${Math.abs(live.vsUsual)} ${live.vsUsual > 0 ? 'above' : 'below'} your usual`}</span>}
            </div>
            <div className="bar" role="progressbar" aria-label="Readiness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={live.score}>
              <span style={{ width: `${live.score}%` }} />
            </div>
            <p className="small">{BAND_ADVICE[live.band!]}</p>
            {live.notes.map((n) => <p key={n} className="small notice" role="note">{n}</p>)}
            <ul className="readiness-parts xsmall muted">
              {live.parts.map((p) => <li key={p.factor}><span>{FACTOR_LABEL[p.factor]}</span><span className="tabular">{p.score}</span></li>)}
              {live.missing.map((f) => <li key={f}><span>{FACTOR_LABEL[f]}</span><span>not answered</span></li>)}
            </ul>
          </>
        )}
      </section>

      <section className="card stack" aria-labelledby="r-check">
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <h2 id="r-check" className="spacer" style={{ fontSize: '1.125rem' }}>Check-in</h2>
          <input className="input" type="date" aria-label="Check-in date" value={day} max={today} style={{ maxWidth: 170 }} onChange={(e) => { setDay(e.target.value || today); setStatus(''); }} />
        </div>
        <label className="field">
          <span>Sleep last night (hours)</span>
          <NumberInput className="input" value={form.sleepHours} onValue={(v) => setForm((f) => ({ ...f, sleepHours: v }))} aria-label="Hours slept" style={{ maxWidth: 140 }} />
        </label>
        {SCALE_FACTORS.map((f) => (
          <ScalePicker key={f} factor={f} value={form[f] as Scale | undefined} onChange={(v) => setForm((x) => ({ ...x, [f]: v }))} />
        ))}
        <label className="field">
          <span>Note (optional)</span>
          <input className="input" value={form.note ?? ''} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="e.g. late night, legs sore from squats" />
        </label>
        <div role="status" aria-live="polite" className="small" style={{ color: 'var(--accent)' }}>{status}</div>
        <div className="row">
          <button type="button" className="btn spacer" disabled={answered === 0} onClick={() => void save()}>{saved ? 'Update check-in' : 'Save check-in'}</button>
          {saved && <button type="button" className="btn btn-ghost" onClick={async () => { await deleteCheckIn(day); setStatus('Check-in deleted.'); }}>Delete</button>}
        </div>
      </section>

      {recent.length > 0 && (
        <section className="card" aria-labelledby="r-hist">
          <h2 id="r-hist" style={{ fontSize: '1.125rem', marginBottom: 8 }}>Last 2 weeks</h2>
          <ul className="list">
            {recent.map((c) => {
              const r = readiness(c, history);
              return (
                <li key={c.day}>
                  <button type="button" className="list-row" onClick={() => { setDay(c.day); setStatus(''); window.scrollTo?.({ top: 0, behavior: 'smooth' }); }}>
                    <span className="spacer">
                      <span style={{ display: 'block', fontWeight: 500 }}>{dayLabel(c.day, today)}</span>
                      <span className="small muted">
                        {[c.sleepHours !== undefined ? `${c.sleepHours} h sleep` : null, c.energy ? `energy ${c.energy}` : null, c.soreness ? `soreness ${c.soreness}` : null, c.note].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className="tabular">{r.score ?? '–'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
