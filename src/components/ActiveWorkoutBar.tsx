import { Link, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useActiveWorkout } from '../data/hooks';
import { formatDuration } from '../domain/training';
import '../screens/train/train.css';

/** Shown on every screen except the logger while a workout is running, so it is one tap away. */
export function ActiveWorkoutBar() {
  const active = useActiveWorkout();
  const { pathname } = useLocation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [active]);
  // Home and Train already show a Resume card.
  if (!active || ['/train/workout', '/home', '/train'].includes(pathname)) return null;
  const rest = active.restEndsAt ? Math.ceil((active.restEndsAt - now) / 1000) : 0;
  return (
    <Link to="/train/workout" className="active-bar" aria-label={`Resume ${active.name}`}>
      <span className="spacer">
        <span style={{ display: 'block', fontWeight: 600 }}>{active.name}</span>
        <span className="small muted tabular">{formatDuration(now - active.startedAt)}{rest > 0 ? ` · rest ${formatDuration(rest * 1000)}` : ''}</span>
      </span>
      <span className="btn" aria-hidden="true">Resume</span>
    </Link>
  );
}
