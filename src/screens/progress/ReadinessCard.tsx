import { Link } from 'react-router-dom';
import { CardIcon } from '../../components/CardIcon';
import { CheckInIcon } from '../../components/Icons';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { addDays, localDay } from '../../domain/dates';
import { BAND_ADVICE, BAND_LABEL, MIN_FACTORS, readiness } from '../../domain/readiness';
import { Estimate } from '../../components/Estimate';
import { Ring } from '../../components/Ring';
import '../../components/Ring.css';
import '../../components/ActionTiles.css';
import '../fuel/fuel.css';

const SLEEP_GOAL_H = 8;
const STRESS_WORD = { 1: 'Calm', 2: 'Calm', 3: 'Some', 4: 'High', 5: 'High' } as const;
const SORE_WORD = { 1: 'None', 2: 'Mild', 3: 'Mild', 4: 'Sore', 5: 'Very sore' } as const;
const hoursText = (h: number) => `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`;

function Meter({ label, pct }: { label: string; pct: number }) {
  return (
    <div className="macro">
      <div className="row small">
        <span className="spacer">{label}</span>
        <span className="tabular">{pct}%</span>
      </div>
      <div className="bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** A small glowing figure tile, like the shortcut tiles (v0.8n). */
export function StatTile({ label, value, warm }: { label: string; value: string; warm?: boolean }) {
  return (
    <div className="fig-tile">
      <span>{label}</span>
      <b className={warm ? 'warm' : undefined}>{value}</b>
    </div>
  );
}

/** HM-05 Home card: a day's readiness estimate (today unless Home is showing another day), or a quick way to check in. */
export function ReadinessCard({ day = localDay() }: { day?: string }) {
  const isToday = day === localDay();
  const history = useLiveQuery(() => db.checkIns.where('day').between(addDays(day, -60), day, true, true).toArray(), [day]);
  if (!history) return <section className="card" aria-label="Readiness" />;
  const mine = history.find((c) => c.day === day);
  const r = mine ? readiness(mine, history) : null;
  const to = '/progress?view=recover';

  return (
    <section className="card stack" aria-labelledby="h-ready">
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <CardIcon Icon={CheckInIcon} tint="pink" />
        <span className="card-label spacer" id="h-ready">Readiness</span>
        {r?.score != null && (
          <Estimate method={['From that morning\'s check-in answers only: sleep, soreness, energy and stress.', 'A guide for the day, not a medical assessment.']} />
        )}
      </div>
      {r?.score != null ? (
        <>
          <div className="ring-split">
            {mine!.sleepHours ? (
              <Ring value={mine!.sleepHours} max={SLEEP_GOAL_H} label="Sleep last night">
                <b>{hoursText(mine!.sleepHours)}</b>
                <small>/ {SLEEP_GOAL_H}h 0m</small>
              </Ring>
            ) : (
              <Ring value={r.score} max={100} label="Readiness score">
                <b>{r.score}</b>
                <small>/ 100</small>
              </Ring>
            )}
            <div className="macro-grid">
              {mine!.sleepQuality && <Meter label="Sleep quality" pct={(mine!.sleepQuality - 1) * 25} />}
              <Meter label="Readiness" pct={r.score} />
              {mine!.energy && <Meter label="Energy" pct={(mine!.energy - 1) * 25} />}
            </div>
          </div>
          <div className="row" style={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
            <span className="small">Readiness {r.score} / 100 · {BAND_LABEL[r.band!]}</span>
            <span className="spacer" />
            {r.vsUsual !== null && <span className="small muted">{r.vsUsual === 0 ? 'About your usual' : `${Math.abs(r.vsUsual)} ${r.vsUsual > 0 ? 'above' : 'below'} your usual`}</span>}
          </div>
          <div className="fig-tiles">
            <StatTile label="Stress" value={mine!.stress ? STRESS_WORD[mine!.stress] : '—'} warm={(mine!.stress ?? 0) >= 4} />
            <StatTile label="Soreness" value={mine!.soreness ? SORE_WORD[mine!.soreness] : '—'} warm={(mine!.soreness ?? 0) >= 4} />
            <StatTile label="Energy" value={mine!.energy ? `${(mine!.energy - 1) * 25}%` : '—'} />
            <StatTile label="Sleep" value={mine!.sleepHours ? hoursText(mine!.sleepHours) : '—'} />
          </div>
          <p className="small">{BAND_ADVICE[r.band!]}</p>
          {r.notes[0] && <p className="small notice" role="note">{r.notes[0]}</p>}
          <Link to={to} className="small">Edit check-in</Link>
        </>
      ) : !isToday ? (
        <p className="small muted">{mine ? 'Not enough answers that day for an estimate.' : day > localDay() ? 'Check in on the morning of this day.' : 'No check-in this day.'}</p>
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
