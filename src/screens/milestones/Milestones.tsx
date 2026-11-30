import { Link } from 'react-router-dom';
import { CardIcon } from '../../components/CardIcon';
import { TrophyIcon } from '../../components/Icons';
import { addDays, localDay } from '../../domain/dates';
import { summarize, type Milestone } from '../../domain/milestones';
import { useMilestones } from './useMilestones';
import './milestones.css';

const fmt = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const isNew = (m: Milestone) => !!m.achievedOn && m.achievedOn >= addDays(localDay(), -7);

/** MS-01 Milestones: what you've reached and what's next. */
export function Milestones() {
  const all = useMilestones();
  if (!all) return null;
  const { earned, next } = summarize(all);
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <div className="row">
        <h2 className="spacer" style={{ fontSize: '1.125rem' }}>Milestones</h2>
        <span className="small muted">{earned.length} of {all.length} reached</span>
      </div>

      <section className="card stack" aria-labelledby="ms-earned">
        <span className="card-label" id="ms-earned">Reached</span>
        {earned.length === 0 ? (
          <p className="small muted">Your first one comes with your first workout, or a week of logging food.</p>
        ) : (
          <ul className="ms-list">
            {earned.map((m) => (
              <li key={m.id} className="ms-item">
                <span className="ms-badge" aria-hidden="true">★</span>
                <span className="spacer">
                  <span style={{ display: 'block', fontWeight: 600 }}><span>{m.title}</span>{isNew(m) && <span className="tag tag-info" style={{ marginLeft: 8 }}>New</span>}</span>
                  <span className="xsmall muted">{m.group} · {fmt(m.achievedOn!)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {next.length > 0 && (
        <section className="card stack" aria-labelledby="ms-next">
          <span className="card-label" id="ms-next">Up next</span>
          <ul className="ms-list">
            {next.map((m) => (
              <li key={m.id} className="macro">
                <div className="row small">
                  <span className="spacer">{m.title} <span className="xsmall muted">· {m.group}</span></span>
                  <span className="tabular">{Math.floor(m.have).toLocaleString('en-US')} / {m.need.toLocaleString('en-US')}</span>
                </div>
                <div className="bar" role="progressbar" aria-label={m.title} aria-valuemin={0} aria-valuemax={m.need} aria-valuenow={Math.floor(m.have)}>
                  <span style={{ width: `${Math.min(100, (m.have / m.need) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="xsmall muted">Counted from your own logs on this device, including imported workouts. <Link to="/home">Back to Today</Link></p>
    </div>
  );
}

/** HM-06 Home card: the latest milestone and the closest next one. */
export function MilestonesCard() {
  const all = useMilestones();
  if (!all) return <section className="card" aria-label="Milestones" />;
  const { earned, next } = summarize(all);
  const latest = earned[0];
  const closest = [...next].sort((a, b) => b.have / b.need - a.have / a.need)[0];
  return (
    <section className="card stack" aria-labelledby="h-ms">
      <div className="row">
        <CardIcon Icon={TrophyIcon} tint="gold" />
        <span className="card-label spacer" id="h-ms">Milestones</span>
        <Link to="/milestones" className="small">See all</Link>
      </div>
      {latest ? (
        <p className="small"><span aria-hidden="true">★ </span><b>{latest.title}</b> <span className="muted">· {fmt(latest.achievedOn!)}</span>{isNew(latest) && <span className="tag tag-info" style={{ marginLeft: 8 }}>New</span>}</p>
      ) : (
        <p className="small muted">Your first milestone comes with your first workout.</p>
      )}
      {closest && (
        <div className="macro">
          <div className="row small">
            <span className="spacer muted">Next: {closest.title}</span>
            <span className="tabular">{Math.floor(closest.have).toLocaleString('en-US')} / {closest.need.toLocaleString('en-US')}</span>
          </div>
          <div className="bar" role="progressbar" aria-label={`Next: ${closest.title}`} aria-valuemin={0} aria-valuemax={closest.need} aria-valuenow={Math.floor(closest.have)}>
            <span style={{ width: `${Math.min(100, (closest.have / closest.need) * 100)}%` }} />
          </div>
        </div>
      )}
    </section>
  );
}
