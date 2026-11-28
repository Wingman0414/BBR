import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { addDays, localDay } from '../../domain/dates';
import { BAND_ADVICE, BAND_LABEL, MIN_FACTORS, readiness } from '../../domain/readiness';
import { Estimate } from '../../components/Estimate';

/** HM-05 Home card: today's readiness estimate, or a quick way to check in. */
export function ReadinessCard() {
  const today = localDay();
  const history = useLiveQuery(() => db.checkIns.where('day').between(addDays(today, -60), today, true, true).toArray(), [today]);
  if (!history) return <section className="card" aria-label="Readiness" />;
  const mine = history.find((c) => c.day === today);
  const r = mine ? readiness(mine, history) : null;
  const to = '/progress?view=recover';

  return (
    <section className="card stack" aria-labelledby="h-ready">
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <span className="card-label spacer" id="h-ready">Readiness</span>
        {r?.score != null && (
          <Estimate method={['From this morning\'s check-in answers only: sleep, soreness, energy and stress.', 'A guide for the day, not a medical assessment.']} />
        )}
      </div>
      {r?.score != null ? (
        <>
          <div className="row" style={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
            <span className="big-number">{r.score}</span>
            <span className="small">/ 100 · {BAND_LABEL[r.band!]}</span>
            <span className="spacer" />
            {r.vsUsual !== null && <span className="small muted">{r.vsUsual === 0 ? 'About your usual' : `${Math.abs(r.vsUsual)} ${r.vsUsual > 0 ? 'above' : 'below'} your usual`}</span>}
          </div>
          <div className="bar" role="progressbar" aria-label="Readiness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={r.score}>
            <span style={{ width: `${r.score}%` }} />
          </div>
          <p className="small">{BAND_ADVICE[r.band!]}</p>
          {r.notes[0] && <p className="small notice" role="note">{r.notes[0]}</p>}
          <Link to={to} className="small">Edit check-in</Link>
        </>
      ) : (
        <>
          <p className="small muted">
            {mine
              ? `Answer at least ${MIN_FACTORS} questions to see today's estimate.`
              : 'How did you sleep, and how do you feel? Five quick questions give you a readiness estimate for today.'}
          </p>
          <Link to={to} className="btn btn-soft btn-block">{mine ? 'Finish check-in' : '30-second check-in'}</Link>
        </>
      )}
    </section>
  );
}
